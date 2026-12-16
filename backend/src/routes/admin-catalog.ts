import express, { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, fromDb, parse } from '../lib/http.js';
import { crud, pagination, range, slugify } from '../lib/admin.js';
import { downloadImage, optimizeImage, storeImage } from '../lib/images.js';

/** Catalogue (gérant) : produits, variantes, photos, stock, fichiers, catégories, marques. */
export const adminCatalog = Router();

const money = z.number().min(0).max(1_000_000);
const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();

// ---------- Produits ----------
const productBody = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Slug : lettres minuscules, chiffres et tirets')
    .max(80)
    .optional(),
  brand_id: z.uuid().nullable().optional(),
  category_id: z.uuid().nullable().optional(),
  short_description: nullableText(300),
  description: nullableText(10_000),
  specs: z.record(z.string(), z.string().max(300)).optional(),
  has_5g: z.boolean().optional(),
  status: z.enum(['active', 'arriving', 'hidden']).optional(),
  is_new: z.boolean().optional(),
  is_featured: z.boolean().optional(),
  warranty: nullableText(100),
  compatible_with: z.array(z.string().trim().min(2).max(60)).max(40).optional(),
  seo_title: nullableText(70),
  seo_description: nullableText(170),
});

const variantBody = z.object({
  sku: nullableText(60),
  color_name: nullableText(40),
  color_hex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  storage_gb: z.number().int().positive().nullable().optional(),
  ram_gb: z.number().int().positive().nullable().optional(),
  price: money,
  compare_at_price: money.nullable().optional(),
  is_default: z.boolean().optional(),
  is_active: z.boolean().optional(),
  position: z.number().int().optional(),
});

adminCatalog.get('/products', async (req, res) => {
  const q = parse(
    pagination.extend({
      q: z.string().trim().max(80).optional(),
      status: z.enum(['active', 'arriving', 'hidden']).optional(),
      category_id: z.uuid().optional(),
      brand_id: z.uuid().optional(),
    }),
    req.query,
  );
  let query = db
    .from('products')
    .select(
      'id, name, slug, status, is_new, is_featured, price_from, total_stock, sales_count, updated_at, brand:brands(name), category:categories(name), images:product_images(url, position)',
      { count: 'exact' },
    )
    .order('updated_at', { ascending: false });
  if (q.q) query = query.ilike('name', `%${q.q.replace(/[%_]/g, ' ')}%`);
  if (q.status) query = query.eq('status', q.status);
  if (q.category_id) query = query.eq('category_id', q.category_id);
  if (q.brand_id) query = query.eq('brand_id', q.brand_id);
  const [from, to] = range(q.page, q.perPage);
  const { data, error, count } = await query.range(from, to);
  if (error) fromDb(error);
  res.json({
    items: data.map(({ images, ...p }) => ({
      ...p,
      image: [...(images ?? [])].sort((a, b) => a.position - b.position)[0]?.url ?? null,
    })),
    total: count ?? 0,
    page: q.page,
    perPage: q.perPage,
  });
});

async function getProduct(id: string) {
  const { data, error } = await db
    .from('products')
    .select('*, images:product_images(*), variants:product_variants(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Produit introuvable');
  data.images?.sort((a: { position: number }, b: { position: number }) => a.position - b.position);
  data.variants?.sort((a: { position: number }, b: { position: number }) => a.position - b.position);
  return data;
}

adminCatalog.get('/products/:id', async (req, res) => {
  res.json(await getProduct(req.params.id));
});

/** Création d’un produit avec ses variantes (et ses photos déjà envoyées). */
adminCatalog.post('/products', async (req, res) => {
  const b = parse(
    productBody.extend({
      variants: z
        .array(variantBody.extend({ stock: z.number().int().min(0).default(0) }))
        .min(1, 'Au moins une variante (prix)'),
      images: z.array(z.object({ url: z.url(), alt: nullableText(150) })).optional(),
    }),
    req.body,
  );
  const { variants, images, ...product } = b;
  const { data: p, error } = await db
    .from('products')
    .insert({ ...product, slug: product.slug ?? slugify(product.name) })
    .select('id')
    .single();
  if (error) fromDb(error);

  const { error: vErr } = await db.from('product_variants').insert(
    variants.map((v, i) => ({
      ...v,
      product_id: p.id,
      position: v.position ?? i,
      is_default: v.is_default ?? i === 0,
    })),
  );
  if (vErr) {
    await db.from('products').delete().eq('id', p.id);
    fromDb(vErr);
  }
  // Le stock initial est tracé dans l’historique des mouvements
  const { data: created } = await db.from('product_variants').select('id, stock').eq('product_id', p.id);
  const moves = (created ?? []).filter((v) => v.stock > 0);
  if (moves.length) {
    await db.from('stock_movements').insert(
      moves.map((v) => ({
        variant_id: v.id,
        quantity: v.stock,
        reason: 'reassort',
        note: 'Stock initial',
        created_by: req.user!.id,
      })),
    );
  }
  if (images?.length) {
    await db.from('product_images').insert(images.map((im, i) => ({ ...im, product_id: p.id, position: i })));
  }
  res.status(201).json(await getProduct(p.id));
});

adminCatalog.patch('/products/:id', async (req, res) => {
  const b = parse(productBody.partial(), req.body);
  const { error } = await db.from('products').update(b).eq('id', req.params.id);
  if (error) fromDb(error);
  res.json(await getProduct(req.params.id));
});

/** Suppression : si le produit a déjà été commandé, il est masqué au lieu d’être supprimé. */
adminCatalog.delete('/products/:id', async (req, res) => {
  const { count } = await db
    .from('order_items')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', req.params.id);
  if (count) {
    await db.from('products').update({ status: 'hidden' }).eq('id', req.params.id);
    res.json({ hidden: true, message: 'Produit déjà commandé : il a été masqué au lieu d’être supprimé' });
    return;
  }
  const { error } = await db.from('products').delete().eq('id', req.params.id);
  if (error) fromDb(error);
  res.status(204).end();
});

// ---------- Variantes ----------
adminCatalog.post('/products/:id/variants', async (req, res) => {
  const b = parse(variantBody.extend({ stock: z.number().int().min(0).default(0) }), req.body);
  const { data, error } = await db
    .from('product_variants')
    .insert({ ...b, product_id: req.params.id })
    .select()
    .single();
  if (error) fromDb(error);
  if (data.stock > 0) {
    await db.from('stock_movements').insert({
      variant_id: data.id,
      quantity: data.stock,
      reason: 'reassort',
      note: 'Stock initial',
      created_by: req.user!.id,
    });
  }
  res.status(201).json(data);
});

/** Le stock ne se modifie pas ici (voir /variants/:id/stock) pour garder l’historique. */
adminCatalog.patch('/variants/:id', async (req, res) => {
  const b = parse(variantBody.partial(), req.body);
  const { data, error } = await db
    .from('product_variants')
    .update(b)
    .eq('id', req.params.id)
    .select()
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Variante introuvable');
  res.json(data);
});

adminCatalog.delete('/variants/:id', async (req, res) => {
  const { count } = await db
    .from('order_items')
    .select('id', { count: 'exact', head: true })
    .eq('variant_id', req.params.id);
  if (count) {
    await db.from('product_variants').update({ is_active: false }).eq('id', req.params.id);
    res.json({ deactivated: true, message: 'Variante déjà commandée : elle a été désactivée' });
    return;
  }
  const { error } = await db.from('product_variants').delete().eq('id', req.params.id);
  if (error) fromDb(error);
  res.status(204).end();
});

// ---------- Stock ----------
adminCatalog.post('/variants/:id/stock', async (req, res) => {
  const b = parse(
    z.object({
      quantity: z
        .number()
        .int()
        .refine((n) => n !== 0, 'Quantité non nulle'),
      reason: z.enum(['reassort', 'correction', 'retour']).default('reassort'),
      note: z.string().trim().max(200).optional(),
    }),
    req.body,
  );
  const { data, error } = await db.rpc('adjust_stock', {
    p_variant_id: req.params.id,
    p_quantity: b.quantity,
    p_reason: b.reason,
    p_note: b.note ?? null,
    p_actor: req.user!.id,
  });
  if (error) {
    if (error.code === '23514') throw new HttpError(400, 'Le stock ne peut pas devenir négatif');
    fromDb(error);
  }
  res.json({ stock: data });
});

adminCatalog.get('/stock/movements', async (req, res) => {
  const q = parse(pagination.extend({ variant_id: z.uuid().optional() }), req.query);
  let query = db
    .from('stock_movements')
    .select(
      'id, quantity, reason, note, created_at, order:orders(number), by:profiles(first_name, last_name), variant:product_variants(sku, color_name, storage_gb, product:products(name))',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false });
  if (q.variant_id) query = query.eq('variant_id', q.variant_id);
  const [from, to] = range(q.page, q.perPage);
  const { data, error, count } = await query.range(from, to);
  if (error) fromDb(error);
  res.json({ items: data, total: count ?? 0, page: q.page, perPage: q.perPage });
});

// ---------- Photos des produits ----------
adminCatalog.post('/products/:id/images', async (req, res) => {
  const b = parse(z.object({ url: z.url(), alt: nullableText(150) }), req.body);
  const { count } = await db
    .from('product_images')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', req.params.id);
  const { data, error } = await db
    .from('product_images')
    .insert({ ...b, product_id: req.params.id, position: count ?? 0 })
    .select()
    .single();
  if (error) fromDb(error);
  res.status(201).json(data);
});

/** Nouvel ordre des photos : liste des id dans l’ordre voulu (la 1re = photo principale). */
adminCatalog.put('/products/:id/images/order', async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.uuid()).min(1) }), req.body);
  await Promise.all(
    ids.map((id, position) =>
      db.from('product_images').update({ position }).eq('id', id).eq('product_id', req.params.id),
    ),
  );
  res.json((await getProduct(req.params.id)).images);
});

adminCatalog.delete('/images/:id', async (req, res) => {
  const { data, error } = await db
    .from('product_images')
    .delete()
    .eq('id', req.params.id)
    .select('url')
    .maybeSingle();
  if (error) fromDb(error);
  if (data?.url) await removeStorageFile(data.url);
  res.status(204).end();
});

// ---------- Envoi de fichiers (Supabase Storage) ----------
// Le navigateur envoie le fichier DIRECTEMENT à Supabase avec une URL signée :
// les vidéos ne passent pas par Render (plus rapide, pas de limite de taille côté API).
const ALLOWED: Record<string, { bucket: 'products' | 'media'; maxMb: number }> = {
  'image/webp': { bucket: 'products', maxMb: 5 },
  'image/jpeg': { bucket: 'products', maxMb: 5 },
  'image/png': { bucket: 'products', maxMb: 5 },
  'image/avif': { bucket: 'products', maxMb: 5 },
  'image/svg+xml': { bucket: 'media', maxMb: 1 },
  'video/mp4': { bucket: 'media', maxMb: 25 },
  'video/webm': { bucket: 'media', maxMb: 25 },
};

adminCatalog.post('/uploads/sign', async (req, res) => {
  const b = parse(
    z.object({
      purpose: z.enum(['product', 'slide', 'banner', 'category', 'brand']),
      filename: z.string().trim().min(1).max(120),
      contentType: z.string(),
      size: z.number().int().positive(),
    }),
    req.body,
  );
  const rule = ALLOWED[b.contentType];
  if (!rule)
    throw new HttpError(400, 'Format non accepté (images : WebP, JPEG, PNG, AVIF ; vidéos : MP4, WebM)');
  if (b.contentType.startsWith('video/') && b.purpose !== 'slide' && b.purpose !== 'banner') {
    throw new HttpError(400, 'Les vidéos sont acceptées seulement pour le slider et les bannières');
  }
  if (b.size > rule.maxMb * 1024 * 1024)
    throw new HttpError(400, `Fichier trop lourd (maximum ${rule.maxMb} Mo)`);

  const bucket = b.purpose === 'product' ? 'products' : 'media';
  const ext = b.filename.includes('.')
    ? b.filename
        .split('.')
        .pop()!
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
    : 'bin';
  const base = slugify(b.filename.replace(/\.[^.]+$/, '')) || 'fichier';
  const path = `${b.purpose}/${new Date().toISOString().slice(0, 7)}/${base}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

  const { data, error } = await db.storage.from(bucket).createSignedUploadUrl(path);
  if (error) throw new HttpError(500, `Stockage indisponible : ${error.message}`);
  const { data: pub } = db.storage.from(bucket).getPublicUrl(path);
  res.json({ bucket, path, token: data.token, signedUrl: data.signedUrl, publicUrl: pub.publicUrl });
});

const purposeSchema = z.enum(['product', 'slide', 'banner', 'category', 'brand']);

/**
 * Envoi d’une image depuis l’ordinateur : le fichier brut arrive dans le corps de la requête,
 * il est compressé (WebP, taille adaptée à l’usage) avant d’être stocké.
 * Les vidéos du slider continuent de passer par /uploads/sign (pas de recompression vidéo).
 */
adminCatalog.post(
  '/media/upload',
  express.raw({ type: ['image/*', 'application/octet-stream'], limit: '15mb' }),
  async (req, res) => {
    const purpose = parse(purposeSchema, req.query.purpose);
    const name = typeof req.query.name === 'string' ? req.query.name.slice(0, 120) : 'image';
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(400, 'Aucune image reçue');
    const img = await optimizeImage(req.body, purpose);
    const url = await storeImage(img.buffer, purpose, name);
    res.status(201).json({
      url,
      width: img.width,
      height: img.height,
      bytes: img.buffer.length,
      originalBytes: img.originalBytes,
    });
  },
);

/** Import d’une image depuis un lien web (Google Images, site d’un fournisseur…) : téléchargée, compressée, stockée chez nous. */
adminCatalog.post('/media/import', async (req, res) => {
  const b = parse(
    z.object({ url: z.string().trim().min(8).max(20_000_000), purpose: purposeSchema }),
    req.body,
  );
  const src = await downloadImage(b.url);
  const img = await optimizeImage(src.buffer, b.purpose);
  const url = await storeImage(img.buffer, b.purpose, src.name);
  res.status(201).json({
    url,
    width: img.width,
    height: img.height,
    bytes: img.buffer.length,
    originalBytes: img.originalBytes,
  });
});

/** Supprime un fichier du stockage à partir de son URL publique (sans erreur s’il n’existe plus). */
async function removeStorageFile(url: string) {
  const m = url.match(/\/storage\/v1\/object\/public\/(products|media)\/(.+)$/);
  if (m) await db.storage.from(m[1]!).remove([decodeURIComponent(m[2]!)]);
}

adminCatalog.delete('/uploads', async (req, res) => {
  const { url } = parse(z.object({ url: z.url() }), req.body);
  await removeStorageFile(url);
  res.status(204).end();
});

// ---------- Catégories et marques ----------
crud(
  adminCatalog,
  '/categories',
  'categories',
  z.object({
    parent_id: z.uuid().nullable().optional(),
    name: z.string().trim().min(2).max(80),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/)
      .max(80)
      .optional(),
    description: nullableText(500),
    icon: nullableText(40),
    image_url: z.url().nullable().optional(),
    banner_url: z.url().nullable().optional(),
    position: z.number().int().optional(),
    show_in_home: z.boolean().optional(),
    is_active: z.boolean().optional(),
  }),
  { order: 'position', slugFrom: 'name' },
);

crud(
  adminCatalog,
  '/brands',
  'brands',
  z.object({
    name: z.string().trim().min(1).max(60),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/)
      .max(80)
      .optional(),
    logo_url: z.url().nullable().optional(),
    position: z.number().int().optional(),
    is_active: z.boolean().optional(),
  }),
  { order: 'position', slugFrom: 'name' },
);
