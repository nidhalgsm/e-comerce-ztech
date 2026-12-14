import { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, fromDb, parse } from '../lib/http.js';
import { pagination, range } from '../lib/admin.js';
import { dt, esc, layout, sendMail } from '../lib/mailer.js';

/** Tableau de bord, commandes, messages, clients — gérant et employés. */
export const adminOrders = Router();

const STATUSES = [
  'nouvelle',
  'confirmee',
  'en_preparation',
  'en_livraison',
  'livree',
  'annulee',
  'retournee',
] as const;

const STATUS_LABEL: Record<(typeof STATUSES)[number], string> = {
  nouvelle: 'Nouvelle',
  confirmee: 'Confirmée',
  en_preparation: 'En préparation',
  en_livraison: 'En cours de livraison',
  livree: 'Livrée',
  annulee: 'Annulée',
  retournee: 'Retournée',
};

// ---------- Tableau de bord ----------
adminOrders.get('/dashboard', async (_req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(startOfDay.getFullYear(), startOfDay.getMonth(), 1);

  const { data: settings } = await db.from('settings').select('value').eq('key', 'orders').maybeSingle();
  const lowStock = Number((settings?.value as Record<string, unknown> | undefined)?.low_stock_threshold ?? 2);

  const [today, toConfirm, month, low, unread, recent] = await Promise.all([
    db
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', startOfDay.toISOString()),
    db.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'nouvelle'),
    db
      .from('orders')
      .select('total, status')
      .gte('created_at', startOfMonth.toISOString())
      .not('status', 'in', '(annulee,retournee)'),
    db
      .from('product_variants')
      .select('id, sku, color_name, storage_gb, stock, product:products!inner(name, status)')
      .eq('is_active', true)
      .eq('product.status', 'active')
      .lte('stock', lowStock)
      .order('stock')
      .limit(20),
    db.from('messages').select('id', { count: 'exact', head: true }).eq('status', 'nouveau'),
    db
      .from('orders')
      .select('id, number, first_name, last_name, phone, total, status, created_at')
      .order('created_at', { ascending: false })
      .limit(10),
  ]);
  for (const r of [today, toConfirm, month, low, unread, recent]) if (r.error) fromDb(r.error);

  const monthOrders = month.data ?? [];
  res.json({
    ordersToday: today.count ?? 0,
    ordersToConfirm: toConfirm.count ?? 0,
    monthOrders: monthOrders.length,
    monthRevenue: Math.round(monthOrders.reduce((s, o) => s + Number(o.total), 0) * 1000) / 1000,
    monthDelivered:
      Math.round(
        monthOrders.filter((o) => o.status === 'livree').reduce((s, o) => s + Number(o.total), 0) * 1000,
      ) / 1000,
    lowStockThreshold: lowStock,
    lowStock: low.data,
    unreadMessages: unread.count ?? 0,
    recentOrders: recent.data,
  });
});

// ---------- Commandes ----------
adminOrders.get('/orders', async (req, res) => {
  const q = parse(
    pagination.extend({
      status: z.enum(STATUSES).optional(),
      q: z.string().trim().max(60).optional(),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
    }),
    req.query,
  );
  let query = db
    .from('orders')
    .select(
      'id, number, first_name, last_name, phone, delivery_mode, total, status, created_at, governorate:governorates(name)',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false });
  if (q.status) query = query.eq('status', q.status);
  if (q.from) query = query.gte('created_at', q.from);
  if (q.to) query = query.lt('created_at', new Date(Date.parse(q.to) + 86_400_000).toISOString());
  if (q.q) {
    const term = q.q.replace(/[,()*%]/g, ' ').trim();
    const digits = term.replace(/\D/g, '');
    const filters = [`number.ilike.*${term}*`, `last_name.ilike.*${term}*`, `first_name.ilike.*${term}*`];
    if (digits.length >= 3) filters.push(`phone.ilike.*${digits}*`);
    query = query.or(filters.join(','));
  }
  const [from, to] = range(q.page, q.perPage);
  const { data, error, count } = await query.range(from, to);
  if (error) fromDb(error);
  res.json({ items: data, total: count ?? 0, page: q.page, perPage: q.perPage });
});

const ORDER_DETAIL = `*, governorate:governorates(name),
  items:order_items(id, product_id, variant_id, product_name, variant_label, unit_price, quantity, line_total),
  history:order_status_history(status, note, created_at, by:profiles(first_name, last_name)),
  promo:promo_codes(code)`;

async function getOrder(id: string) {
  const { data, error } = await db.from('orders').select(ORDER_DETAIL).eq('id', id).maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Commande introuvable');
  data.history?.sort(
    (a: { created_at: string }, b: { created_at: string }) =>
      Date.parse(a.created_at) - Date.parse(b.created_at),
  );
  return data;
}

adminOrders.get('/orders/:id', async (req, res) => {
  res.json(await getOrder(req.params.id));
});

adminOrders.patch('/orders/:id/status', async (req, res) => {
  const b = parse(
    z.object({
      status: z.enum(STATUSES),
      note: z.string().trim().max(300).optional(),
      notify: z.boolean().default(true),
    }),
    req.body,
  );
  const { error } = await db.rpc('set_order_status', {
    p_order_id: req.params.id,
    p_status: b.status,
    p_note: b.note ?? null,
    p_actor: req.user!.id,
  });
  if (error) fromDb(error);
  const order = await getOrder(req.params.id);
  res.json(order);

  if (b.notify && order.email && ['confirmee', 'en_livraison', 'annulee'].includes(b.status)) {
    const text: Record<string, string> = {
      confirmee: 'Votre commande est confirmée. Nous la préparons.',
      en_livraison: 'Votre commande est en route ! Le livreur vous appellera.',
      annulee: 'Votre commande a été annulée. Contactez-nous pour toute question.',
    };
    void sendMail({
      to: order.email,
      subject: `Commande ${order.number} : ${STATUS_LABEL[b.status]} — Z.TECH`,
      html: layout(
        `Commande ${order.number} : ${STATUS_LABEL[b.status]}`,
        `<p>Bonjour ${esc(order.first_name)},</p><p>${text[b.status]}</p><p>Total : <strong>${dt(order.total)}</strong></p>`,
      ),
    });
  }
});

adminOrders.patch('/orders/:id', async (req, res) => {
  const b = parse(z.object({ internal_note: z.string().trim().max(1000).nullable() }), req.body);
  const { error } = await db.from('orders').update(b).eq('id', req.params.id);
  if (error) fromDb(error);
  res.json(await getOrder(req.params.id));
});

/** Lien WhatsApp avec le message de confirmation déjà écrit. */
adminOrders.get('/orders/:id/whatsapp', async (req, res) => {
  const o = await getOrder(req.params.id);
  const lines = (o.items ?? [])
    .map(
      (i: { product_name: string; variant_label: string | null; quantity: number }) =>
        `• ${i.product_name}${i.variant_label ? ` (${i.variant_label})` : ''} × ${i.quantity}`,
    )
    .join('\n');
  const where = o.delivery_mode === 'magasin' ? 'Retrait en magasin' : `Livraison : ${o.address}, ${o.city}`;
  const text = `Bonjour ${o.first_name}, ici Z.TECH 👋\nNous avons bien reçu votre commande ${o.number} :\n${lines}\n${where}\nTotal à payer à la livraison : ${dt(o.total)}\nMerci de nous confirmer votre commande en répondant à ce message.`;
  const phone = String(o.phone).replace(/\D/g, '');
  res.json({
    url: `https://wa.me/${phone.length === 8 ? `216${phone}` : phone}?text=${encodeURIComponent(text)}`,
    text,
  });
});

/** Bon de livraison imprimable (HTML). */
adminOrders.get('/orders/:id/print', async (req, res) => {
  const o = await getOrder(req.params.id);
  const rows = (o.items ?? [])
    .map(
      (i: {
        product_name: string;
        variant_label: string | null;
        quantity: number;
        unit_price: number;
        line_total: number;
      }) =>
        `<tr><td>${esc(i.product_name)}${i.variant_label ? `<br><small>${esc(i.variant_label)}</small>` : ''}</td><td>${i.quantity}</td><td>${dt(i.unit_price)}</td><td>${dt(i.line_total)}</td></tr>`,
    )
    .join('');
  res.type('html')
    .send(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bon ${esc(o.number)}</title>
<style>body{font-family:Arial,sans-serif;color:#222;margin:32px}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:16px}
td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}.tot td{font-weight:bold}.box{border:1px solid #ccc;padding:12px;border-radius:8px;margin-top:12px}
@media print{button{display:none}}</style></head><body>
<button onclick="print()">Imprimer</button>
<h1>Z.TECH — Bon de livraison ${esc(o.number)}</h1>
<p>Date : ${new Date(o.created_at).toLocaleString('fr-TN')}</p>
<div class="box"><strong>${esc(o.first_name)} ${esc(o.last_name)}</strong><br>Tél : ${esc(o.phone)}${o.phone2 ? ` / ${esc(o.phone2)}` : ''}<br>
${o.delivery_mode === 'magasin' ? 'Retrait en magasin' : `${esc(o.address)}<br>${esc(o.city)} ${esc(o.postal_code ?? '')}, ${esc(o.governorate?.name ?? '')}${o.landmark ? `<br>Repère : ${esc(o.landmark)}` : ''}`}
${o.note ? `<br>Note : ${esc(o.note)}` : ''}</div>
<table><tr><th>Produit</th><th>Qté</th><th>Prix</th><th>Total</th></tr>${rows}
<tr><td colspan="3">Livraison</td><td>${dt(o.shipping_fee)}</td></tr>
${Number(o.discount) > 0 ? `<tr><td colspan="3">Remise</td><td>− ${dt(o.discount)}</td></tr>` : ''}
<tr class="tot"><td colspan="3">Total à payer à la livraison</td><td>${dt(o.total)}</td></tr></table>
</body></html>`);
});

// ---------- Messages ----------
adminOrders.get('/messages', async (req, res) => {
  const q = parse(pagination.extend({ status: z.enum(['nouveau', 'traite']).optional() }), req.query);
  let query = db.from('messages').select('*', { count: 'exact' }).order('created_at', { ascending: false });
  if (q.status) query = query.eq('status', q.status);
  const [from, to] = range(q.page, q.perPage);
  const { data, error, count } = await query.range(from, to);
  if (error) fromDb(error);
  res.json({ items: data, total: count ?? 0, page: q.page, perPage: q.perPage });
});

adminOrders.patch('/messages/:id', async (req, res) => {
  const b = parse(z.object({ status: z.enum(['nouveau', 'traite']) }), req.body);
  const { data, error } = await db
    .from('messages')
    .update({ status: b.status, handled_by: b.status === 'traite' ? req.user!.id : null })
    .eq('id', req.params.id)
    .select()
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Message introuvable');
  res.json(data);
});

// ---------- Clients (regroupés par téléphone, avec ou sans compte) ----------
adminOrders.get('/customers', async (req, res) => {
  const q = parse(pagination.extend({ q: z.string().trim().max(60).optional() }), req.query);
  let query = db
    .from('orders')
    .select('phone, first_name, last_name, email, user_id, total, status, created_at')
    .order('created_at', { ascending: false })
    .limit(5000);
  if (q.q) {
    const term = q.q.replace(/[,()*%]/g, ' ').trim();
    query = query.or(
      `phone.ilike.*${term.replace(/\D/g, '') || term}*,last_name.ilike.*${term}*,first_name.ilike.*${term}*`,
    );
  }
  const { data, error } = await query;
  if (error) fromDb(error);

  const map = new Map<
    string,
    {
      phone: string;
      name: string;
      email: string | null;
      hasAccount: boolean;
      orders: number;
      spent: number;
      lastOrder: string;
    }
  >();
  for (const o of data) {
    const key = o.phone.slice(-8);
    const c = map.get(key) ?? {
      phone: o.phone,
      name: `${o.first_name} ${o.last_name}`,
      email: o.email,
      hasAccount: false,
      orders: 0,
      spent: 0,
      lastOrder: o.created_at,
    };
    c.orders += 1;
    if (o.status === 'livree') c.spent += Number(o.total);
    c.hasAccount ||= Boolean(o.user_id);
    c.email ??= o.email;
    map.set(key, c);
  }
  const all = [...map.values()];
  const [from] = range(q.page, q.perPage);
  res.json({ items: all.slice(from, from + q.perPage), total: all.length, page: q.page, perPage: q.perPage });
});
