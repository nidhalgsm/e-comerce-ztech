import { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, fromDb, parse } from '../lib/http.js';
import { optionalText, tnPhone } from '../lib/validation.js';
import { requireAuth } from '../lib/auth.js';
import { CARD_SELECT, fromTableRow } from '../lib/cards.js';
import { buildInvoice } from '../lib/invoice.js';
import { orderOfUser, reviewBody, reviewableItems, saveReview } from '../lib/reviews.js';

/** Espace client (compte facultatif). Toutes les routes exigent un jeton Supabase. */
export const account = Router();
account.use(requireAuth());

account.get('/', async (req, res) => {
  const { data, error } = await db
    .from('profiles')
    .select('id, role, first_name, last_name, phone, email, newsletter')
    .eq('id', req.user!.id)
    .single();
  if (error) fromDb(error);
  res.json(data);
});

account.patch('/', async (req, res) => {
  const b = parse(
    z.object({
      first_name: z.string().trim().min(1).max(60).optional(),
      last_name: z.string().trim().min(1).max(60).optional(),
      phone: tnPhone.optional(),
      newsletter: z.boolean().optional(),
    }),
    req.body,
  );
  const { data, error } = await db
    .from('profiles')
    .update(b)
    .eq('id', req.user!.id)
    .select('id, role, first_name, last_name, phone, email, newsletter')
    .single();
  if (error) fromDb(error);
  res.json(data);
});

// ---------- Adresses ----------
const addressBody = z.object({
  label: z.string().trim().min(1).max(40).default('Maison'),
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().min(1).max(60),
  phone: tnPhone,
  governorate_id: z.number().int().min(1).max(24),
  city: z.string().trim().min(1).max(80),
  address: z.string().trim().min(1).max(200),
  postal_code: optionalText(10),
  landmark: optionalText(120),
  is_default: z.boolean().default(false),
});

account.get('/addresses', async (req, res) => {
  const { data, error } = await db
    .from('addresses')
    .select('*, governorate:governorates(name)')
    .eq('user_id', req.user!.id)
    .order('is_default', { ascending: false })
    .order('created_at');
  if (error) fromDb(error);
  res.json(data);
});

async function clearDefault(userId: string) {
  await db.from('addresses').update({ is_default: false }).eq('user_id', userId).eq('is_default', true);
}

account.post('/addresses', async (req, res) => {
  const b = parse(addressBody, req.body);
  const { count } = await db
    .from('addresses')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', req.user!.id);
  const isDefault = b.is_default || !count;
  if (isDefault) await clearDefault(req.user!.id);
  const { data, error } = await db
    .from('addresses')
    .insert({ ...b, is_default: isDefault, user_id: req.user!.id })
    .select()
    .single();
  if (error) fromDb(error);
  res.status(201).json(data);
});

account.patch('/addresses/:id', async (req, res) => {
  const b = parse(addressBody.partial(), req.body);
  if (b.is_default) await clearDefault(req.user!.id);
  const { data, error } = await db
    .from('addresses')
    .update(b)
    .eq('id', req.params.id)
    .eq('user_id', req.user!.id)
    .select()
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Adresse introuvable');
  res.json(data);
});

account.delete('/addresses/:id', async (req, res) => {
  const { error } = await db.from('addresses').delete().eq('id', req.params.id).eq('user_id', req.user!.id);
  if (error) fromDb(error);
  res.status(204).end();
});

// ---------- Commandes ----------
account.get('/orders', async (req, res) => {
  const { data, error } = await db
    .from('orders')
    .select('number, created_at, status, total, items:order_items(quantity)')
    .eq('user_id', req.user!.id)
    .order('created_at', { ascending: false });
  if (error) fromDb(error);
  res.json(
    data.map(({ items, ...o }) => ({
      ...o,
      total: Number(o.total),
      articles: (items ?? []).reduce((s, i) => s + i.quantity, 0),
    })),
  );
});

account.get('/orders/:number', async (req, res) => {
  const { data, error } = await db
    .from('orders')
    .select(
      `number, created_at, status, delivery_mode, city, address, postal_code, subtotal, shipping_fee, discount, total, payment_method,
       governorate:governorates(name),
       items:order_items(product_name, variant_label, unit_price, quantity, line_total),
       history:order_status_history(status, created_at)`,
    )
    .eq('user_id', req.user!.id)
    .eq('number', req.params.number.toUpperCase())
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Commande introuvable');
  res.json(data);
});

/** Facture PDF d’une commande du client (dès la confirmation). */
account.get('/orders/:number/invoice', async (req, res) => {
  const order = await orderOfUser(req.params.number, req.user!.id);
  const { pdf, number } = await buildInvoice(order.id);
  res
    .type('application/pdf')
    .setHeader('Content-Disposition', `attachment; filename="Facture-${number}.pdf"`)
    .send(pdf);
});

// ---------- Avis (commandes livrées) ----------
account.get('/orders/:number/reviews', async (req, res) => {
  res.json(await reviewableItems(await orderOfUser(req.params.number, req.user!.id)));
});

account.post('/orders/:number/reviews', async (req, res) => {
  const body = parse(reviewBody, req.body);
  await saveReview(await orderOfUser(req.params.number, req.user!.id), body, req.user!.id);
  res.status(201).json({ ok: true, message: 'Merci ! Votre avis sera publié après vérification.' });
});

// ---------- Favoris ----------
account.get('/favorites', async (req, res) => {
  const { data, error } = await db
    .from('favorites')
    .select(`created_at, product:products(${CARD_SELECT})`)
    .eq('user_id', req.user!.id)
    .order('created_at', { ascending: false });
  if (error) fromDb(error);
  res.json(data.filter((f) => f.product).map((f) => fromTableRow(f.product as never)));
});

/** Ajoute un ou plusieurs favoris (fusion des favoris enregistrés dans le navigateur). */
account.post('/favorites', async (req, res) => {
  const { product_ids } = parse(z.object({ product_ids: z.array(z.uuid()).min(1).max(200) }), req.body);
  const { error } = await db.from('favorites').upsert(
    product_ids.map((id) => ({ user_id: req.user!.id, product_id: id })),
    { onConflict: 'user_id,product_id', ignoreDuplicates: true },
  );
  if (error) fromDb(error);
  res.status(204).end();
});

account.delete('/favorites/:productId', async (req, res) => {
  const { error } = await db
    .from('favorites')
    .delete()
    .eq('user_id', req.user!.id)
    .eq('product_id', req.params.productId);
  if (error) fromDb(error);
  res.status(204).end();
});
