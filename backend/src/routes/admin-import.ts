import express, { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, fromDb, parse } from '../lib/http.js';
import { slugify } from '../lib/admin.js';
import { buildTemplate, parseCatalog, type BrandRef, type CategoryRef } from '../lib/catalog-excel.js';
import { downloadImage, optimizeImage, storeImage } from '../lib/images.js';

/** Catalogue en masse (gérant) : modèle Excel, import, remise à zéro, optimisation des photos importées par lien. */
export const adminImport = Router();

const STORAGE_PREFIX = /\/storage\/v1\/object\/public\/(products|media)\//;

async function loadRefs() {
  const [{ data: cats, error: e1 }, { data: brands, error: e2 }] = await Promise.all([
    db.from('categories').select('id, name, slug, parent_id').order('position'),
    db.from('brands').select('id, name, slug').order('position'),
  ]);
  if (e1) fromDb(e1);
  if (e2) fromDb(e2);
  // Nom du parent calculé ici : la jointure Supabase sur la même table ne le renvoie pas de façon fiable.
  const nameById = new Map((cats ?? []).map((c) => [c.id as string, c.name as string]));
  const categories: CategoryRef[] = (cats ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    parent_name: c.parent_id ? (nameById.get(c.parent_id) ?? null) : null,
  }));
  return { categories, brands: (brands ?? []) as BrandRef[] };
}

adminImport.get('/products/import/template', async (_req, res) => {
  const { categories, brands } = await loadRefs();
  const file = await buildTemplate(categories, brands);
  res
    .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    .setHeader('Content-Disposition', 'attachment; filename="ztech-modele-produits.xlsx"')
    .send(file);
});

/** Supprime les photos stockées chez nous (Supabase Storage) pour libérer l’espace. */
async function removeStoredImages(urls: string[]) {
  const byBucket = new Map<string, string[]>();
  for (const u of urls) {
    const m = u.match(/\/storage\/v1\/object\/public\/(products|media)\/(.+)$/);
    if (m) byBucket.set(m[1]!, [...(byBucket.get(m[1]!) ?? []), decodeURIComponent(m[2]!)]);
  }
  for (const [bucket, paths] of byBucket) {
    for (let i = 0; i < paths.length; i += 500) await db.storage.from(bucket).remove(paths.slice(i, i + 500));
  }
}

/** Supprime des produits (variantes, photos, favoris suivent ; les commandes gardent leur copie du nom et du prix). */
async function deleteProducts(ids: string[]) {
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const { data: imgs } = await db.from('product_images').select('url').in('product_id', chunk);
    await removeStoredImages((imgs ?? []).map((x) => x.url));
    const { error } = await db.from('products').delete().in('id', chunk);
    if (error) fromDb(error);
  }
}

/**
 * Import Excel. `apply=0` : vérification seule (aucun enregistrement) ; `apply=1` : enregistrement.
 * `reset=1` : supprime d’abord TOUS les produits existants.
 */
adminImport.post('/products/import', express.raw({ type: () => true, limit: '10mb' }), async (req, res) => {
  const q = parse(
    z.object({ apply: z.enum(['0', '1']).default('0'), reset: z.enum(['0', '1']).default('0') }),
    req.query,
  );
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(400, 'Aucun fichier reçu');

  const { categories, brands } = await loadRefs();
  const { products, errors, warnings } = await parseCatalog(req.body, categories);

  const { data: existingRows } = await db.from('products').select('id, slug');
  const existing = new Map((existingRows ?? []).map((p) => [p.slug, p.id]));
  const brandBySlug = new Map(brands.map((b) => [b.slug, b]));
  const newBrands = [
    ...new Set(products.map((p) => p.brandName).filter((b): b is string => Boolean(b))),
  ].filter((b) => !brandBySlug.has(slugify(b)));
  const replaced = q.reset === '1' ? 0 : products.filter((p) => existing.has(p.slug)).length;

  const summary = {
    products: products.length,
    variants: products.reduce((s, p) => s + p.variants.length, 0),
    images: products.reduce((s, p) => s + p.images.length, 0),
    stock: products.reduce((s, p) => s + p.variants.reduce((t, v) => t + v.stock, 0), 0),
    newBrands,
    replaced,
    deleted: q.reset === '1' ? existing.size : 0,
  };
  const preview = products.slice(0, 50).map((p) => ({
    row: p.row,
    name: p.name,
    category: categories.find((c) => c.id === p.categoryId)?.name ?? '',
    brand: p.brandName,
    variants: p.variants.length,
    priceFrom: Math.min(...p.variants.map((v) => v.price)),
    stock: p.variants.reduce((t, v) => t + v.stock, 0),
    images: p.images.length,
    image: p.images[0] ?? null,
    replaces: q.reset !== '1' && existing.has(p.slug),
  }));

  if (q.apply === '0' || errors.length) {
    res
      .status(errors.length && q.apply === '1' ? 400 : 200)
      .json({ ok: !errors.length, summary, errors, warnings, preview });
    return;
  }

  // ---------- Enregistrement ----------
  if (q.reset === '1') await deleteProducts([...existing.values()]);
  else {
    const toReplace = products.map((p) => existing.get(p.slug)).filter((id): id is string => Boolean(id));
    if (toReplace.length) await deleteProducts(toReplace);
  }

  if (newBrands.length) {
    const { data: created, error } = await db
      .from('brands')
      .insert(newBrands.map((name, i) => ({ name, slug: slugify(name), position: brands.length + i })))
      .select('id, name, slug');
    if (error) fromDb(error);
    for (const b of created ?? []) brandBySlug.set(b.slug, b);
  }

  let created = 0;
  for (let i = 0; i < products.length; i += 100) {
    const chunk = products.slice(i, i + 100);
    const { data: rows, error } = await db
      .from('products')
      .insert(
        chunk.map((p) => ({
          name: p.name,
          slug: p.slug,
          brand_id: p.brandName ? (brandBySlug.get(slugify(p.brandName))?.id ?? null) : null,
          category_id: p.categoryId,
          short_description: p.short_description,
          description: p.description,
          specs: p.specs,
          has_5g: p.has_5g,
          is_new: p.is_new,
          is_featured: p.is_featured,
          status: p.status,
          warranty: p.warranty,
          compatible_with: p.compatible_with,
        })),
      )
      .select('id, slug');
    if (error) fromDb(error);
    const idBySlug = new Map((rows ?? []).map((r) => [r.slug, r.id]));

    const variants = chunk.flatMap((p) =>
      p.variants.map((v, k) => ({
        ...v,
        product_id: idBySlug.get(p.slug)!,
        position: k,
        is_default: k === 0,
        is_active: true,
      })),
    );
    const { data: vRows, error: vErr } = await db
      .from('product_variants')
      .insert(variants)
      .select('id, stock');
    if (vErr) {
      await db
        .from('products')
        .delete()
        .in('id', [...idBySlug.values()]);
      fromDb(vErr);
    }
    const moves = (vRows ?? []).filter((v) => v.stock > 0);
    if (moves.length) {
      await db.from('stock_movements').insert(
        moves.map((v) => ({
          variant_id: v.id,
          quantity: v.stock,
          reason: 'reassort',
          note: 'Import Excel',
          created_by: req.user!.id,
        })),
      );
    }
    const images = chunk.flatMap((p) =>
      p.images.map((url, k) => ({ product_id: idBySlug.get(p.slug)!, url, alt: p.name, position: k })),
    );
    if (images.length) {
      const { error: iErr } = await db.from('product_images').insert(images);
      if (iErr) fromDb(iErr);
    }
    created += rows?.length ?? 0;
  }

  res.status(201).json({ ok: true, created, summary, warnings });
});

/** Remise à zéro du catalogue (tous les produits, leurs variantes et leurs photos stockées). */
adminImport.post('/products/reset', async (req, res) => {
  const { confirm } = parse(z.object({ confirm: z.literal('SUPPRIMER') }), req.body);
  void confirm;
  const { data } = await db.from('products').select('id');
  await deleteProducts((data ?? []).map((p) => p.id));
  res.json({ deleted: data?.length ?? 0 });
});

/** Photos encore hébergées sur un autre site (importées par lien) : à copier chez nous et compresser. */
adminImport.get('/images/external', async (_req, res) => {
  const { data, error } = await db
    .from('product_images')
    .select('id, url, product:products(name)')
    .not('url', 'ilike', '%/storage/v1/object/public/%')
    .order('created_at', { ascending: true })
    .limit(2000);
  if (error) fromDb(error);
  res.json(
    (data ?? [])
      .filter((x) => !STORAGE_PREFIX.test(x.url))
      .map((x) => ({
        id: x.id,
        url: x.url,
        product: (x.product as unknown as { name: string } | null)?.name ?? '',
      })),
  );
});

/** Copie une photo externe dans notre stockage (WebP compressé) et remplace son lien. */
adminImport.post('/images/:id/optimize', async (req, res) => {
  const { data: img, error } = await db
    .from('product_images')
    .select('id, url, alt')
    .eq('id', req.params.id)
    .maybeSingle();
  if (error) fromDb(error);
  if (!img) throw new HttpError(404, 'Photo introuvable');
  if (STORAGE_PREFIX.test(img.url)) {
    res.json({ id: img.id, url: img.url, skipped: true });
    return;
  }
  const src = await downloadImage(img.url);
  const out = await optimizeImage(src.buffer, 'product');
  const url = await storeImage(out.buffer, 'product', img.alt || src.name);
  const { error: uErr } = await db.from('product_images').update({ url }).eq('id', img.id);
  if (uErr) fromDb(uErr);
  res.json({ id: img.id, url, bytes: out.buffer.length, originalBytes: out.originalBytes });
});
