import { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, fromDb, parse } from '../lib/http.js';
import { csvInts, csvList } from '../lib/validation.js';
import { CARD_SELECT, fromSearchRow, fromTableRow } from '../lib/cards.js';
import { accessoriesFor } from './extras.js';

export const catalog = Router();

/** Page d’accueil : slider, bannières, catégories, meilleures ventes, nouveautés, marques. */
catalog.get('/home', async (_req, res) => {
  const now = Date.now();
  const [slides, banners, categories, best, fresh, brands] = await Promise.all([
    db
      .from('slides')
      .select('id, media_type, media_url, mobile_media_url, poster_url, alt, link_url, starts_at, ends_at')
      .eq('is_active', true)
      .order('position'),
    db.from('banners').select('id, slot, image_url, alt, link_url').eq('is_active', true).order('position'),
    db
      .from('categories')
      .select('id, name, slug, icon, image_url')
      .is('parent_id', null)
      .eq('is_active', true)
      .eq('show_in_home', true)
      .order('position'),
    db.rpc('search_products', { p_sort: 'ventes', p_limit: 8 }),
    db
      .from('products')
      .select(CARD_SELECT)
      .neq('status', 'hidden')
      .eq('is_new', true)
      .order('created_at', { ascending: false })
      .limit(8),
    db.from('brands').select('id, name, slug, logo_url').eq('is_active', true).order('position'),
  ]);
  for (const r of [slides, banners, categories, best, fresh, brands]) if (r.error) fromDb(r.error);

  res.json({
    slides: (slides.data ?? [])
      .filter(
        (s) =>
          (!s.starts_at || Date.parse(s.starts_at) <= now) && (!s.ends_at || Date.parse(s.ends_at) > now),
      )
      .slice(0, 6)
      .map(({ starts_at: _s, ends_at: _e, ...rest }) => rest),
    banners: banners.data,
    categories: categories.data,
    bestSellers: (best.data ?? []).map(fromSearchRow),
    newArrivals: (fresh.data ?? []).map((r) => fromTableRow(r as never)),
    brands: brands.data,
  });
});

/** Arborescence des catégories (menu « Toutes les catégories »). */
catalog.get('/categories', async (_req, res) => {
  const { data, error } = await db
    .from('categories')
    .select('id, parent_id, name, slug, icon, image_url, banner_url, position')
    .eq('is_active', true)
    .order('position');
  if (error) fromDb(error);
  const roots = data.filter((c) => !c.parent_id);
  res.json(roots.map((r) => ({ ...r, children: data.filter((c) => c.parent_id === r.id) })));
});

catalog.get('/categories/:slug', async (req, res) => {
  const { data, error } = await db
    .from('categories')
    .select('id, name, slug, description, banner_url, parent:parent_id(name, slug)')
    .eq('slug', req.params.slug)
    .eq('is_active', true)
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Catégorie introuvable');
  res.json(data);
});

catalog.get('/brands', async (_req, res) => {
  const { data, error } = await db
    .from('brands')
    .select('id, name, slug, logo_url')
    .eq('is_active', true)
    .order('position');
  if (error) fromDb(error);
  res.json(data);
});

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(80).optional(),
  brands: csvList,
  min: z.coerce.number().min(0).optional(),
  max: z.coerce.number().min(0).optional(),
  storage: csvInts,
  ram: csvInts,
  colors: csvList,
  availability: z.enum(['en_stock', 'en_arrivage']).optional(),
  network: z.enum(['5g', '4g']).optional(),
  promo: z.enum(['1', 'true']).optional(),
  sort: z.enum(['pertinence', 'prix_asc', 'prix_desc', 'nouveautes', 'ventes']).default('pertinence'),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce
    .number()
    .int()
    .refine((n) => [12, 24, 48].includes(n))
    .default(12),
});

/** Catalogue : recherche, filtres, tri, pagination. */
catalog.get('/products', async (req, res) => {
  const q = parse(listQuery, req.query);
  const { data, error } = await db.rpc('search_products', {
    p_query: q.q ?? null,
    p_category: q.category ?? null,
    p_brands: q.brands ?? null,
    p_price_min: q.min ?? null,
    p_price_max: q.max ?? null,
    p_storage: q.storage?.length ? q.storage : null,
    p_ram: q.ram?.length ? q.ram : null,
    p_colors: q.colors ?? null,
    p_availability: q.availability ?? null,
    p_5g: q.network ? q.network === '5g' : null,
    p_promo_only: Boolean(q.promo),
    p_sort: q.sort,
    p_limit: q.perPage,
    p_offset: (q.page - 1) * q.perPage,
  });
  if (error) fromDb(error);
  const total = Number(data[0]?.total_count ?? 0);
  res.json({
    items: data.map(fromSearchRow),
    total,
    page: q.page,
    perPage: q.perPage,
    pages: Math.max(1, Math.ceil(total / q.perPage)),
  });
});

/** Valeurs disponibles pour les filtres d’une catégorie. */
catalog.get('/filters', async (req, res) => {
  const { category } = parse(z.object({ category: z.string().max(80).optional() }), req.query);
  const { data, error } = await db.rpc('category_filters', { p_category: category ?? null });
  if (error) fromDb(error);
  res.json(data);
});

/** Suggestions pendant la frappe dans la barre de recherche. */
catalog.get('/suggest', async (req, res) => {
  const { q } = parse(z.object({ q: z.string().trim().min(2).max(60) }), req.query);
  const { data, error } = await db.rpc('search_products', { p_query: q, p_limit: 6 });
  if (error) fromDb(error);
  res.json(data.map(fromSearchRow));
});

/** Plusieurs produits par identifiant (favoris, comparateur). */
catalog.get('/products/by-ids', async (req, res) => {
  const { ids } = parse(z.object({ ids: csvList.pipe(z.array(z.uuid()).max(200).optional()) }), req.query);
  if (!ids?.length) {
    res.json([]);
    return;
  }
  const { data, error } = await db
    .from('products')
    .select(
      `${CARD_SELECT}, specs, has_5g, warranty, variants:product_variants(storage_gb, ram_gb, color_name, color_hex, is_active)`,
    )
    .in('id', ids)
    .neq('status', 'hidden');
  if (error) fromDb(error);
  const byId = new Map(data.map((r) => [r.id as string, r]));
  res.json(
    ids
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((r) => {
        const active = (r!.variants ?? []).filter((v: { is_active: boolean }) => v.is_active);
        const uniq = <T>(a: T[]) => [...new Set(a.filter((x) => x !== null && x !== undefined))];
        return {
          ...fromTableRow(r as never),
          specs: r!.specs ?? {},
          has5g: r!.has_5g,
          warranty: r!.warranty,
          storages: uniq(active.map((v: { storage_gb: number | null }) => v.storage_gb)).sort(
            (a, b) => Number(a) - Number(b),
          ),
          rams: uniq(active.map((v: { ram_gb: number | null }) => v.ram_gb)).sort(
            (a, b) => Number(a) - Number(b),
          ),
          colors: uniq(active.map((v: { color_name: string | null }) => v.color_name)),
        };
      }),
  );
});

/** Fiche produit : photos, variantes (prix + stock), caractéristiques, produits similaires. */
catalog.get('/products/:slug', async (req, res) => {
  const { data: p, error } = await db
    .from('products')
    .select(
      `id, name, slug, short_description, description, specs, has_5g, status, warranty, seo_title, seo_description,
       price_from, compare_at_from, total_stock, category_id, compatible_with, rating_avg, rating_count,
       brand:brands(name, slug, logo_url), category:categories(name, slug),
       images:product_images(url, alt, position),
       variants:product_variants(id, sku, color_name, color_hex, storage_gb, ram_gb, price, compare_at_price, stock, is_default, is_active, position)`,
    )
    .eq('slug', req.params.slug)
    .neq('status', 'hidden')
    .maybeSingle();
  if (error) fromDb(error);
  if (!p) throw new HttpError(404, 'Produit introuvable');

  const [{ data: related }, accessories, { data: reviews }] = await Promise.all([
    db
      .from('products')
      .select(CARD_SELECT)
      .eq('category_id', p.category_id)
      .neq('id', p.id)
      .neq('status', 'hidden')
      .order('sales_count', { ascending: false })
      .limit(4),
    accessoriesFor(p.id).catch(() => []),
    db
      .from('product_reviews')
      .select('id, author_name, rating, comment, reply, created_at')
      .eq('product_id', p.id)
      .eq('status', 'publie')
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  res.json({
    ...p,
    images: [...(p.images ?? [])].sort((a, b) => a.position - b.position),
    variants: (p.variants ?? [])
      .filter((v) => v.is_active)
      .sort((a, b) => a.position - b.position)
      .map((v) => ({
        ...v,
        price: Number(v.price),
        compare_at_price: v.compare_at_price === null ? null : Number(v.compare_at_price),
        available: p.status === 'active' && v.stock > 0,
      })),
    related: (related ?? []).map((r) => fromTableRow(r as never)),
    accessories,
    rating: p.rating_count ? { average: Number(p.rating_avg), count: p.rating_count } : null,
    reviews: reviews ?? [],
  });
});
