import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, assertHuman, fromDb, parse } from '../lib/http.js';
import { optionalText, tnPhone } from '../lib/validation.js';
import { optionalAuth } from '../lib/auth.js';
import { dt, esc, layout, sendMail } from '../lib/mailer.js';
import { env } from '../config/env.js';

export const shop = Router();

const items = z
  .array(z.object({ variant_id: z.uuid(), quantity: z.number().int().min(1).max(20) }))
  .min(1, 'Le panier est vide')
  .max(50);

/** Panier : prix et stock à jour (le panier est gardé dans le navigateur). */
shop.post('/cart/check', async (req, res) => {
  const body = parse(z.object({ items: items }), req.body);
  const ids = body.items.map((i) => i.variant_id);
  const { data, error } = await db
    .from('product_variants')
    .select(
      'id, color_name, color_hex, storage_gb, ram_gb, price, compare_at_price, stock, is_active, product:products(id, name, slug, status, images:product_images(url, position))',
    )
    .in('id', ids);
  if (error) fromDb(error);

  const lines = body.items.map((item) => {
    const v = data.find((d) => d.id === item.variant_id);
    const p = v?.product as unknown as
      | {
          id: string;
          name: string;
          slug: string;
          status: string;
          images: { url: string; position: number }[];
        }
      | undefined;
    if (!v || !p || !v.is_active || p.status === 'hidden') {
      return { variant_id: item.variant_id, available: false, reason: 'Produit indisponible' };
    }
    const maxQty = p.status === 'active' ? v.stock : 0;
    return {
      variant_id: v.id,
      product: { id: p.id, name: p.name, slug: p.slug },
      image: [...(p.images ?? [])].sort((a, b) => a.position - b.position)[0]?.url ?? null,
      variant: { color: v.color_name, colorHex: v.color_hex, storage_gb: v.storage_gb, ram_gb: v.ram_gb },
      price: Number(v.price),
      compareAt: v.compare_at_price === null ? null : Number(v.compare_at_price),
      quantity: Math.min(item.quantity, Math.max(maxQty, 0)),
      requested: item.quantity,
      stock: v.stock,
      available: maxQty > 0,
      reason: p.status === 'arriving' ? 'En arrivage' : maxQty <= 0 ? 'Rupture de stock' : undefined,
    };
  });
  const subtotal = lines.reduce((s, l) => s + ('price' in l && l.available ? l.price! * l.quantity! : 0), 0);
  res.json({ lines, subtotal: Math.round(subtotal * 1000) / 1000 });
});

/** Frais de livraison (aperçu dans le panier / la commande). */
shop.post('/shipping/quote', async (req, res) => {
  const b = parse(
    z.object({
      delivery_mode: z.enum(['domicile', 'magasin']),
      governorate_id: z.number().int().min(1).max(24).nullable().optional(),
      subtotal: z.number().min(0),
    }),
    req.body,
  );
  const { data, error } = await db.rpc('shipping_fee_for', {
    p_mode: b.delivery_mode,
    p_governorate: b.governorate_id ?? null,
    p_subtotal: b.subtotal,
  });
  if (error) fromDb(error);
  res.json({ shipping_fee: Number(data) });
});

/** Vérification d’un code promo (aperçu ; la remise est recalculée à la commande). */
shop.post('/promo/check', rateLimit({ windowMs: 15 * 60_000, limit: 30 }), async (req, res) => {
  const b = parse(
    z.object({ code: z.string().trim().min(2).max(40), subtotal: z.number().min(0) }),
    req.body,
  );
  const { data, error } = await db.rpc('check_promo_code', { p_code: b.code, p_subtotal: b.subtotal });
  if (error) fromDb(error);
  const r = data[0];
  if (!r?.promo_id) throw new HttpError(400, r?.message ?? 'Code promo invalide');
  res.json({ code: b.code.toUpperCase(), discount: Number(r.discount), message: r.message });
});

const orderBody = z
  .object({
    first_name: z.string().trim().min(1, 'Prénom obligatoire').max(60),
    last_name: z.string().trim().min(1, 'Nom obligatoire').max(60),
    phone: tnPhone,
    phone2: tnPhone.optional().or(z.literal('').transform(() => undefined)),
    email: z
      .email('E-mail invalide')
      .max(120)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    delivery_mode: z.enum(['domicile', 'magasin']),
    governorate_id: z.number().int().min(1).max(24).optional(),
    city: optionalText(80),
    address: optionalText(200),
    postal_code: optionalText(10),
    landmark: optionalText(120),
    note: optionalText(500),
    promo_code: optionalText(40),
    accept_terms: z.literal(true, 'Veuillez accepter les conditions générales de vente'),
    items,
    website: z.string().optional(),
  })
  .refine((b) => b.delivery_mode === 'magasin' || (b.governorate_id && b.city && b.address), {
    message: 'Adresse de livraison incomplète',
    path: ['address'],
  });

/** Commande (avec ou sans compte). */
shop.post(
  '/orders',
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 10,
    message: { error: 'Trop de commandes, réessayez plus tard' },
  }),
  optionalAuth,
  async (req, res) => {
    assertHuman(req.body);
    const b = parse(orderBody, req.body);
    const { data, error } = await db.rpc('create_order', {
      p_customer: {
        user_id: req.user?.id ?? null,
        first_name: b.first_name,
        last_name: b.last_name,
        phone: b.phone,
        phone2: b.phone2 ?? null,
        email: b.email ?? req.user?.email ?? null,
        delivery_mode: b.delivery_mode,
        governorate_id: b.governorate_id ?? null,
        city: b.city ?? null,
        address: b.address ?? null,
        postal_code: b.postal_code ?? null,
        landmark: b.landmark ?? null,
        note: b.note ?? null,
      },
      p_items: b.items,
      p_promo_code: b.promo_code ?? null,
    });
    if (error) fromDb(error);
    const created = data[0]!;
    res.status(201).json({ number: created.order_number, total: Number(created.total) });

    // E-mails après la réponse : un échec n’empêche jamais la commande.
    void notifyNewOrder(created.order_id);
  },
);

async function notifyNewOrder(orderId: string) {
  const { data: o } = await db
    .from('orders')
    .select(
      'number, first_name, last_name, phone, email, delivery_mode, city, address, subtotal, shipping_fee, discount, total, items:order_items(product_name, variant_label, quantity, line_total)',
    )
    .eq('id', orderId)
    .single();
  if (!o) return;
  const rows = (o.items ?? [])
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${esc(i.product_name)}${i.variant_label ? `<br><span style="color:#6b6b6b;font-size:13px">${esc(i.variant_label)}</span>` : ''} × ${i.quantity}</td><td style="text-align:right">${dt(i.line_total)}</td></tr>`,
    )
    .join('');
  const summary = `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
<tr><td style="padding-top:10px;color:#555">Livraison</td><td style="text-align:right;padding-top:10px">${dt(o.shipping_fee)}</td></tr>
${Number(o.discount) > 0 ? `<tr><td style="color:#555">Remise</td><td style="text-align:right">− ${dt(o.discount)}</td></tr>` : ''}
<tr><td style="font-weight:bold;padding-top:6px">Total à payer</td><td style="text-align:right;font-weight:bold;color:#c2410c">${dt(o.total)}</td></tr></table>`;

  if (o.email) {
    await sendMail({
      to: o.email,
      subject: `Commande ${o.number} reçue — Z.TECH`,
      html: layout(
        `Merci ${o.first_name}, votre commande est enregistrée`,
        `<p>Numéro de commande : <strong>${esc(o.number)}</strong>. Un conseiller vous appelle pour la confirmer avant l’envoi.</p>${summary}
<p style="color:#555;font-size:13px">Paiement à la livraison. Gardez ce numéro pour suivre votre commande.</p>`,
      ),
    });
  }
  if (env.SHOP_NOTIFY_EMAIL) {
    await sendMail({
      to: env.SHOP_NOTIFY_EMAIL,
      subject: `🛒 Nouvelle commande ${o.number} — ${dt(o.total)}`,
      html: layout(
        `Nouvelle commande ${o.number}`,
        `<p>${esc(o.first_name)} ${esc(o.last_name)} — ${esc(o.phone)}<br>${o.delivery_mode === 'magasin' ? 'Retrait en magasin' : `${esc(o.address)}, ${esc(o.city)}`}</p>${summary}`,
      ),
    });
  }
}

/** Suivi de commande sans compte : numéro + téléphone. */
shop.post(
  '/orders/track',
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 20,
    message: { error: 'Trop de tentatives, réessayez plus tard' },
  }),
  async (req, res) => {
    const b = parse(z.object({ number: z.string().trim().min(4).max(20), phone: tnPhone }), req.body);
    const { data, error } = await db.rpc('track_order', { p_number: b.number, p_phone: b.phone });
    if (error) fromDb(error);
    if (!data) throw new HttpError(404, 'Aucune commande ne correspond à ce numéro et ce téléphone');
    res.json(data);
  },
);
