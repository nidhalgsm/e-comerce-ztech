import { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, fromDb, parse } from '../lib/http.js';
import { optionalText } from '../lib/validation.js';
import { buildInvoice } from '../lib/invoice.js';
import { esc, layout, sendMail } from '../lib/mailer.js';
import { env } from '../config/env.js';

/** Back-office : alertes de retour en stock, avis clients, factures — gérant et employés. */
export const adminExtras = Router();

// ---------- Factures ----------
adminExtras.get('/orders/:id/invoice', async (req, res) => {
  const { pdf, number } = await buildInvoice(req.params.id, { staff: true });
  res
    .type('application/pdf')
    .setHeader('Content-Disposition', `inline; filename="Facture-${number}.pdf"`)
    .send(pdf);
});

// ---------- Alertes « Prévenez-moi » ----------
interface AlertRow {
  id: string;
  channel: 'whatsapp' | 'email';
  contact: string;
  name: string | null;
  status: 'attente' | 'prevenu' | 'annule';
  created_at: string;
  notified_at: string | null;
  variant: { color_name: string | null; storage_gb: number | null; stock: number } | null;
  product: { id: string; name: string; slug: string; status: string; total_stock: number } | null;
}

/** Alertes groupées par produit ; « disponible » = le produit peut de nouveau être commandé. */
adminExtras.get('/stock-alerts', async (req, res) => {
  const { status } = parse(
    z.object({ status: z.enum(['attente', 'prevenu', 'annule']).default('attente') }),
    req.query,
  );
  const { data, error } = await db
    .from('stock_alerts')
    .select(
      'id, channel, contact, name, status, created_at, notified_at, variant:product_variants(color_name, storage_gb, stock), product:products(id, name, slug, status, total_stock)',
    )
    .eq('status', status)
    .order('created_at', { ascending: true })
    .limit(1000);
  if (error) fromDb(error);
  const groups = new Map<
    string,
    { product: NonNullable<AlertRow['product']>; available: boolean; alerts: AlertRow[] }
  >();
  for (const a of data as unknown as AlertRow[]) {
    if (!a.product) continue;
    const g = groups.get(a.product.id) ?? {
      product: a.product,
      available: a.product.status === 'active' && a.product.total_stock > 0,
      alerts: [],
    };
    g.alerts.push(a);
    groups.set(a.product.id, g);
  }
  res.json(
    [...groups.values()].sort(
      (x, y) => Number(y.available) - Number(x.available) || y.alerts.length - x.alerts.length,
    ),
  );
});

/** Prévient les clients en attente d’un produit : e-mails envoyés tout de suite,
 *  liens WhatsApp renvoyés au back-office (un clic par client). */
adminExtras.post('/stock-alerts/notify/:productId', async (req, res) => {
  const { data: p, error: e1 } = await db
    .from('products')
    .select('id, name, slug, status, total_stock')
    .eq('id', req.params.productId)
    .maybeSingle();
  if (e1) fromDb(e1);
  if (!p) throw new HttpError(404, 'Produit introuvable');
  if (p.status !== 'active' || p.total_stock <= 0)
    throw new HttpError(400, 'Ce produit n’est pas encore disponible à la commande');

  const { data: alerts, error } = await db
    .from('stock_alerts')
    .select('id, channel, contact, name')
    .eq('product_id', p.id)
    .eq('status', 'attente');
  if (error) fromDb(error);

  const url = `${env.siteUrl}/produit/${p.slug}`;
  const text = `Bonjour, bonne nouvelle : « ${p.name} » est de nouveau disponible chez Z.TECH. ${url}`;
  const emails = alerts.filter((a) => a.channel === 'email');
  await Promise.all(
    emails.map((a) =>
      sendMail({
        to: a.contact,
        subject: `${p.name} est de nouveau disponible`,
        html: layout(
          'Bonne nouvelle !',
          `<p>${a.name ? `Bonjour ${esc(a.name)},<br>` : ''}« ${esc(p.name)} » est de nouveau disponible chez Z.TECH.</p>
<p><a href="${esc(url)}" style="display:inline-block;background:#c2410c;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Voir le produit</a></p>
<p style="color:#71717a;font-size:13px">Vous recevez ce message car vous avez demandé à être prévenu(e).</p>`,
        ),
      }),
    ),
  );
  if (emails.length) {
    const { error: e2 } = await db
      .from('stock_alerts')
      .update({ status: 'prevenu', notified_at: new Date().toISOString() })
      .in(
        'id',
        emails.map((a) => a.id),
      );
    if (e2) fromDb(e2);
  }
  res.json({
    emailed: emails.length,
    emailConfigured: Boolean(env.RESEND_API_KEY),
    whatsapp: alerts
      .filter((a) => a.channel === 'whatsapp')
      .map((a) => ({
        id: a.id,
        contact: a.contact,
        name: a.name,
        url: `https://wa.me/${a.contact.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`,
      })),
  });
});

adminExtras.patch('/stock-alerts/:id', async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['attente', 'prevenu', 'annule']) }), req.body);
  const { error } = await db
    .from('stock_alerts')
    .update({ status, notified_at: status === 'prevenu' ? new Date().toISOString() : null })
    .eq('id', req.params.id);
  if (error) fromDb(error);
  res.status(204).end();
});

// ---------- Avis clients ----------
adminExtras.get('/reviews', async (req, res) => {
  const { status } = parse(
    z.object({ status: z.enum(['en_attente', 'publie', 'masque']).default('en_attente') }),
    req.query,
  );
  const { data, error } = await db
    .from('product_reviews')
    .select(
      'id, author_name, rating, comment, reply, status, created_at, product:products(name, slug), order:orders(number)',
    )
    .eq('status', status)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) fromDb(error);
  res.json(data);
});

adminExtras.patch('/reviews/:id', async (req, res) => {
  const b = parse(
    z.object({ status: z.enum(['en_attente', 'publie', 'masque']).optional(), reply: optionalText(800) }),
    req.body,
  );
  const patch: Record<string, unknown> = {};
  if (b.status) patch.status = b.status;
  if ('reply' in req.body) patch.reply = b.reply ?? null;
  const { error } = await db.from('product_reviews').update(patch).eq('id', req.params.id);
  if (error) fromDb(error);
  res.status(204).end();
});

adminExtras.delete('/reviews/:id', async (req, res) => {
  const { error } = await db.from('product_reviews').delete().eq('id', req.params.id);
  if (error) fromDb(error);
  res.status(204).end();
});

/** Compteurs pour le menu du back-office. */
adminExtras.get('/extras/counts', async (_req, res) => {
  const [r, a] = await Promise.all([
    db.from('product_reviews').select('id', { count: 'exact', head: true }).eq('status', 'en_attente'),
    db.from('stock_alerts').select('id', { count: 'exact', head: true }).eq('status', 'attente'),
  ]);
  res.json({ reviews: r.count ?? 0, alerts: a.count ?? 0 });
});
