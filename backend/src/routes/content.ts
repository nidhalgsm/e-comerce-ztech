import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, assertHuman, fromDb, parse } from '../lib/http.js';
import { optionalText, tnPhone } from '../lib/validation.js';
import { esc, layout, sendMail } from '../lib/mailer.js';
import { env } from '../config/env.js';

export const content = Router();

/** Paramètres publics : coordonnées, livraison, réseaux sociaux, accueil. */
content.get('/settings', async (_req, res) => {
  const { data, error } = await db.from('settings').select('key, value');
  if (error) fromDb(error);
  const all = Object.fromEntries(data.map((r) => [r.key, r.value])) as Record<
    string,
    Record<string, unknown>
  >;
  res.json({
    store: all.store ?? {},
    shipping: all.shipping ?? {},
    social: all.social ?? {},
    home: all.home ?? {},
    orders: { allow_preorder: Boolean(all.orders?.allow_preorder) },
  });
});

content.get('/governorates', async (_req, res) => {
  const { data, error } = await db
    .from('governorates')
    .select('id, name, shipping_fee, delivery_days')
    .eq('is_active', true)
    .order('name');
  if (error) fromDb(error);
  res.json(data);
});

content.get('/pages/:slug', async (req, res) => {
  const { data, error } = await db
    .from('pages')
    .select('slug, title, content, updated_at')
    .eq('slug', req.params.slug)
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Page introuvable');
  res.json(data);
});

content.get('/faq', async (_req, res) => {
  const { data, error } = await db
    .from('faq')
    .select('id, question, answer')
    .eq('is_active', true)
    .order('position');
  if (error) fromDb(error);
  res.json(data);
});

const limiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  message: { error: 'Trop de messages, réessayez plus tard' },
});

/** Bulle de contact (« Écrire ici ») et formulaire de la page Aide. */
content.post('/messages', limiter, async (req, res) => {
  assertHuman(req.body);
  const b = parse(
    z.object({
      source: z.enum(['bulle', 'contact']),
      name: optionalText(80),
      phone: tnPhone,
      email: z
        .email()
        .max(120)
        .optional()
        .or(z.literal('').transform(() => undefined)),
      subject: optionalText(80),
      body: z.string().trim().min(2, 'Message trop court').max(3000),
      website: z.string().optional(),
    }),
    req.body,
  );
  const { error } = await db.from('messages').insert({
    source: b.source,
    name: b.name ?? null,
    phone: b.phone,
    email: b.email ?? null,
    subject: b.subject ?? null,
    body: b.body,
  });
  if (error) fromDb(error);
  res.status(201).json({ ok: true });

  if (env.SHOP_NOTIFY_EMAIL) {
    void sendMail({
      to: env.SHOP_NOTIFY_EMAIL,
      subject: `💬 Nouveau message (${b.source === 'bulle' ? 'bulle' : 'formulaire'}) — ${b.phone}`,
      html: layout(
        'Nouveau message',
        `<p><strong>${esc(b.name ?? 'Client')}</strong> — ${esc(b.phone)}${b.email ? ` — ${esc(b.email)}` : ''}</p>
${b.subject ? `<p>Sujet : ${esc(b.subject)}</p>` : ''}<p style="white-space:pre-line">${esc(b.body)}</p>`,
      ),
    });
  }
});

content.post('/newsletter', limiter, async (req, res) => {
  assertHuman(req.body);
  const { contact } = parse(
    z.object({
      contact: z
        .string()
        .trim()
        .max(120)
        .refine(
          (v) => z.email().safeParse(v).success || tnPhone.safeParse(v).success,
          'Entrez un e-mail ou un numéro WhatsApp',
        ),
      website: z.string().optional(),
    }),
    req.body,
  );
  const value = contact.includes('@') ? contact.toLowerCase() : tnPhone.parse(contact);
  const { error } = await db
    .from('newsletter_subscribers')
    .upsert({ contact: value }, { onConflict: 'contact', ignoreDuplicates: true });
  if (error) fromDb(error);
  res.status(201).json({ ok: true });
});
