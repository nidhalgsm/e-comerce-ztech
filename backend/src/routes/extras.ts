import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, assertHuman, fromDb, parse } from '../lib/http.js';
import { optionalText, tnPhone } from '../lib/validation.js';
import { CARD_SELECT, fromTableRow } from '../lib/cards.js';
import { buildInvoice } from '../lib/invoice.js';
import { orderByNumberPhone, reviewBody, reviewableItems, saveReview } from '../lib/reviews.js';
import { esc, layout, sendMail } from '../lib/mailer.js';
import { env } from '../config/env.js';

/** Fonctions publiques ajoutées : alertes de retour en stock, accessoires, avis, facture. */
export const extras = Router();

const limit = (n: number, minutes = 15) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit: n,
    message: { error: 'Trop de tentatives, réessayez plus tard' },
  });

/** Accessoires compatibles avec les produits du panier (coques, verres trempés, chargeurs…). */
extras.post('/cart/accessories', async (req, res) => {
  const { product_ids } = parse(z.object({ product_ids: z.array(z.uuid()).min(1).max(30) }), req.body);
  const results = await Promise.all(
    product_ids.map((id) => db.rpc('compatible_accessories', { p_product_id: id, p_limit: 6 })),
  );
  const ids: string[] = [];
  for (const r of results) {
    if (r.error) fromDb(r.error);
    for (const p of (r.data ?? []) as { id: string }[]) {
      if (!product_ids.includes(p.id) && !ids.includes(p.id)) ids.push(p.id);
    }
  }
  if (!ids.length) {
    res.json([]);
    return;
  }
  const { data, error } = await db.from('products').select(CARD_SELECT).in('id', ids.slice(0, 8));
  if (error) fromDb(error);
  const byId = new Map(data.map((r) => [r.id as string, r]));
  res.json(
    ids
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((r) => fromTableRow(r as never)),
  );
});

/** « Prévenez-moi » : un produit épuisé ou en arrivage. */
extras.post('/stock-alerts', limit(10), async (req, res) => {
  assertHuman(req.body);
  const b = parse(
    z.object({
      product_id: z.uuid(),
      variant_id: z.uuid().optional(),
      channel: z.enum(['whatsapp', 'email']),
      contact: z.string().trim().min(3).max(120),
      name: optionalText(60),
    }),
    req.body,
  );
  const contact =
    b.channel === 'whatsapp'
      ? parse(tnPhone, b.contact)
      : parse(z.email('Adresse e-mail invalide'), b.contact.toLowerCase());
  const { data: p, error: e1 } = await db
    .from('products')
    .select('id, name, status')
    .eq('id', b.product_id)
    .maybeSingle();
  if (e1) fromDb(e1);
  if (!p || p.status === 'hidden') throw new HttpError(404, 'Produit introuvable');
  const { error } = await db.from('stock_alerts').insert({
    product_id: b.product_id,
    variant_id: b.variant_id ?? null,
    channel: b.channel,
    contact,
    name: b.name ?? null,
  });
  // Déjà inscrit pour ce produit : on répond comme si c’était nouveau
  if (error && error.code !== '23505') fromDb(error);
  if (!error && env.SHOP_NOTIFY_EMAIL) {
    void sendMail({
      to: env.SHOP_NOTIFY_EMAIL,
      subject: `🔔 Alerte stock : ${p.name}`,
      html: layout(
        'Un client attend un produit',
        `<p>${esc(p.name)}<br>${esc(b.channel)} : ${esc(contact)}</p>`,
      ),
    });
  }
  res.status(201).json({ ok: true });
});

const orderAccess = z.object({ number: z.string().trim().min(4).max(20), phone: tnPhone });

/** Avis : produits notables d’une commande livrée (client sans compte : numéro + téléphone). */
extras.post('/reviews/eligible', limit(30), async (req, res) => {
  const b = parse(orderAccess, req.body);
  res.json(await reviewableItems(await orderByNumberPhone(b.number, b.phone)));
});

extras.post('/reviews', limit(20), async (req, res) => {
  assertHuman(req.body);
  const b = parse(orderAccess.extend(reviewBody.shape), req.body);
  await saveReview(await orderByNumberPhone(b.number, b.phone), b);
  res.status(201).json({ ok: true, message: 'Merci ! Votre avis sera publié après vérification.' });
});

/** Avis publiés d’un produit (pagination simple). */
extras.get('/products/:id/reviews', async (req, res) => {
  const { page } = parse(z.object({ page: z.coerce.number().int().min(1).max(100).default(1) }), req.query);
  const { data, error, count } = await db
    .from('product_reviews')
    .select('id, author_name, rating, comment, reply, created_at', { count: 'exact' })
    .eq('product_id', req.params.id)
    .eq('status', 'publie')
    .order('created_at', { ascending: false })
    .range((page - 1) * 10, page * 10 - 1);
  if (error) fromDb(error);
  res.json({ reviews: data, total: count ?? 0 });
});

/** Facture PDF (client sans compte : numéro + téléphone). */
extras.post('/orders/track/invoice', limit(20), async (req, res) => {
  const b = parse(orderAccess, req.body);
  const order = await orderByNumberPhone(b.number, b.phone);
  const { pdf, number } = await buildInvoice(order.id);
  res
    .type('application/pdf')
    .setHeader('Content-Disposition', `attachment; filename="Facture-${number}.pdf"`)
    .send(pdf);
});

/** Accessoires compatibles d’un produit (fiche produit). */
export async function accessoriesFor(productId: string) {
  const { data, error } = await db.rpc('compatible_accessories', { p_product_id: productId, p_limit: 8 });
  if (error) fromDb(error);
  const ids = ((data ?? []) as { id: string }[]).map((p) => p.id);
  if (!ids.length) return [];
  const { data: cards, error: e2 } = await db.from('products').select(CARD_SELECT).in('id', ids);
  if (e2) fromDb(e2);
  const byId = new Map(cards.map((r) => [r.id as string, r]));
  return ids
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((r) => fromTableRow(r as never));
}

/** Adresses du site pour sitemap.xml (produits, catégories, marques). */
extras.get('/sitemap', async (_req, res) => {
  const [p, c, b] = await Promise.all([
    db.from('products').select('slug, updated_at').neq('status', 'hidden').limit(20000),
    db.from('categories').select('slug, updated_at').eq('is_active', true),
    db.from('brands').select('slug, updated_at').eq('is_active', true),
  ]);
  for (const r of [p, c, b]) if (r.error) fromDb(r.error);
  res.json({ products: p.data, categories: c.data, brands: b.data });
});
