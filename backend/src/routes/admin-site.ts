import { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { HttpError, fromDb, parse } from '../lib/http.js';
import { crud } from '../lib/admin.js';

/** Site (gérant) : slider, bannières, pages, FAQ, codes promo, paramètres, livraison, équipe. */
export const adminSite = Router();

const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();
const dateTime = z.iso.datetime({ offset: true }).nullable().optional();

// ---------- Slider (1 à 6 slides actives) ----------
const slideBody = z.object({
  position: z.number().int().optional(),
  media_type: z.enum(['image', 'video']),
  media_url: z.url(),
  mobile_media_url: z.url().nullable().optional(),
  poster_url: z.url().nullable().optional(),
  alt: nullableText(150),
  link_url: nullableText(300),
  is_active: z.boolean().optional(),
  starts_at: dateTime,
  ends_at: dateTime,
});

async function assertSlideLimit(excludeId?: string) {
  let q = db.from('slides').select('id', { count: 'exact', head: true }).eq('is_active', true);
  if (excludeId) q = q.neq('id', excludeId);
  const { count } = await q;
  if ((count ?? 0) >= 6)
    throw new HttpError(400, 'Maximum 6 slides actives : désactivez-en une avant d’en ajouter');
}

adminSite.get('/slides', async (_req, res) => {
  const { data, error } = await db.from('slides').select('*').order('position');
  if (error) fromDb(error);
  res.json(data);
});
adminSite.post('/slides', async (req, res) => {
  const b = parse(slideBody, req.body);
  if (b.is_active !== false) await assertSlideLimit();
  const { data, error } = await db.from('slides').insert(b).select().single();
  if (error) fromDb(error);
  res.status(201).json(data);
});
adminSite.patch('/slides/:id', async (req, res) => {
  const b = parse(slideBody.partial(), req.body);
  if (b.is_active === true) await assertSlideLimit(req.params.id);
  const { data, error } = await db.from('slides').update(b).eq('id', req.params.id).select().maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Slide introuvable');
  res.json(data);
});
adminSite.delete('/slides/:id', async (req, res) => {
  const { error } = await db.from('slides').delete().eq('id', req.params.id);
  if (error) fromDb(error);
  res.status(204).end();
});
/** Nouvel ordre des slides : liste des id dans l’ordre voulu. */
adminSite.put('/slides-order', async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.uuid()).min(1).max(50) }), req.body);
  await Promise.all(ids.map((id, position) => db.from('slides').update({ position }).eq('id', id)));
  res.status(204).end();
});

// ---------- Bannières, FAQ, codes promo ----------
crud(
  adminSite,
  '/banners',
  'banners',
  z.object({
    slot: z.string().trim().min(1).max(40),
    image_url: z.url(),
    alt: nullableText(150),
    link_url: nullableText(300),
    position: z.number().int().optional(),
    is_active: z.boolean().optional(),
  }),
  { order: 'position' },
);

crud(
  adminSite,
  '/faq',
  'faq',
  z.object({
    question: z.string().trim().min(3).max(200),
    answer: z.string().trim().min(1).max(3000),
    position: z.number().int().optional(),
    is_active: z.boolean().optional(),
  }),
  { order: 'position' },
);

crud(
  adminSite,
  '/promo-codes',
  'promo_codes',
  z.object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .transform((v) => v.toUpperCase())
      .refine((v) => /^[A-Z0-9_-]+$/.test(v), 'Lettres, chiffres, - et _ seulement'),
    type: z.enum(['pourcentage', 'montant']),
    value: z.number().positive().max(100_000),
    min_order: z.number().min(0).optional(),
    starts_at: dateTime,
    ends_at: dateTime,
    max_uses: z.number().int().positive().nullable().optional(),
    is_active: z.boolean().optional(),
  }),
  {
    order: 'created_at',
    ascending: false,
    check: (b) => {
      if (b.type === 'pourcentage' && typeof b.value === 'number' && b.value > 100) {
        throw new HttpError(400, 'Un pourcentage ne dépasse pas 100');
      }
    },
  },
);

// ---------- Pages d’information ----------
adminSite.get('/pages', async (_req, res) => {
  const { data, error } = await db.from('pages').select('slug, title, updated_at').order('slug');
  if (error) fromDb(error);
  res.json(data);
});
adminSite.put('/pages/:slug', async (req, res) => {
  const b = parse(
    z.object({ title: z.string().trim().min(2).max(120), content: z.string().max(50_000) }),
    req.body,
  );
  const { data, error } = await db
    .from('pages')
    .upsert({ slug: req.params.slug, ...b })
    .select()
    .single();
  if (error) fromDb(error);
  res.json(data);
});

// ---------- Paramètres ----------
const settingSchemas = {
  store: z.object({
    name: z.string().max(60),
    phone: z.string().max(40),
    whatsapp: z.string().max(20),
    email: z.string().max(120),
    address: z.string().max(300),
    hours: z.string().max(200),
    map_url: z.url().nullable().optional(),
    map_query: z.string().max(300).nullable().optional(),
  }),
  shipping: z.object({
    default_fee: z.number().min(0),
    free_from: z.number().min(0).nullable(),
    delay_grand_tunis: z.string().max(60),
    delay_other: z.string().max(60),
    store_pickup: z.boolean(),
  }),
  orders: z.object({
    allow_preorder: z.boolean(),
    notify_email: z.string().max(120).optional(),
    low_stock_threshold: z.number().int().min(0).max(100).optional(),
  }),
  social: z.object({
    facebook: z.url().nullable().optional(),
    instagram: z.url().nullable().optional(),
    tiktok: z.url().nullable().optional(),
    youtube: z.url().nullable().optional(),
  }),
  home: z.object({ slider_autoplay_seconds: z.number().int().min(2).max(30) }),
  invoice: z.object({
    legal_name: z.string().max(120).optional(),
    tax_id: z.string().max(40).optional(),
    rc: z.string().max(40).optional(),
    address: z.string().max(300).optional(),
    phone: z.string().max(40).optional(),
    email: z.string().max(120).optional(),
    vat_rate: z.number().min(0).max(30),
    stamp_duty: z.number().min(0).max(10),
    footer: z.string().max(300).optional(),
  }),
} as const;

adminSite.get('/settings', async (_req, res) => {
  const { data, error } = await db.from('settings').select('key, value, updated_at');
  if (error) fromDb(error);
  res.json(Object.fromEntries(data.map((r) => [r.key, r.value])));
});

adminSite.put('/settings/:key', async (req, res) => {
  const key = req.params.key as keyof typeof settingSchemas;
  const schema = settingSchemas[key];
  if (!schema) throw new HttpError(404, 'Paramètre inconnu');
  const value = parse(schema, req.body);
  const { data, error } = await db.from('settings').upsert({ key, value }).select('key, value').single();
  if (error) fromDb(error);
  res.json(data);
});

// ---------- Livraison par gouvernorat ----------
adminSite.get('/governorates', async (_req, res) => {
  const { data, error } = await db.from('governorates').select('*').order('name');
  if (error) fromDb(error);
  res.json(data);
});
adminSite.patch('/governorates/:id', async (req, res) => {
  const b = parse(
    z.object({
      shipping_fee: z.number().min(0).nullable().optional(),
      delivery_days: nullableText(40),
      is_active: z.boolean().optional(),
    }),
    req.body,
  );
  const { data, error } = await db
    .from('governorates')
    .update(b)
    .eq('id', Number(req.params.id))
    .select()
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Gouvernorat introuvable');
  res.json(data);
});

// ---------- Équipe (gérant / employés) ----------
adminSite.get('/team', async (_req, res) => {
  const { data, error } = await db
    .from('profiles')
    .select('id, email, first_name, last_name, phone, role, created_at')
    .in('role', ['employe', 'gerant'])
    .order('created_at');
  if (error) fromDb(error);
  res.json(data);
});

/** Crée un compte employé (ou donne un rôle à un compte existant avec cet e-mail). */
adminSite.post('/team', async (req, res) => {
  const b = parse(
    z.object({
      email: z.email(),
      password: z.string().min(8, 'Mot de passe : 8 caractères minimum').max(72),
      first_name: z.string().trim().min(1).max(60),
      last_name: z.string().trim().min(1).max(60),
      role: z.enum(['employe', 'gerant']).default('employe'),
    }),
    req.body,
  );
  const { data: existing } = await db
    .from('profiles')
    .select('id')
    .eq('email', b.email.toLowerCase())
    .maybeSingle();
  let id = existing?.id as string | undefined;
  if (!id) {
    const { data, error } = await db.auth.admin.createUser({
      email: b.email.toLowerCase(),
      password: b.password,
      email_confirm: true,
      user_metadata: { first_name: b.first_name, last_name: b.last_name },
    });
    if (error) throw new HttpError(400, `Création du compte impossible : ${error.message}`);
    id = data.user.id;
  }
  const { data, error } = await db
    .from('profiles')
    .update({ role: b.role, first_name: b.first_name, last_name: b.last_name })
    .eq('id', id)
    .select('id, email, first_name, last_name, role')
    .single();
  if (error) fromDb(error);
  res.status(201).json(data);
});

adminSite.patch('/team/:id', async (req, res) => {
  const { role } = parse(z.object({ role: z.enum(['client', 'employe', 'gerant']) }), req.body);
  if (req.params.id === req.user!.id)
    throw new HttpError(400, 'Vous ne pouvez pas changer votre propre rôle');
  if (role !== 'gerant') {
    const { count } = await db
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'gerant')
      .neq('id', req.params.id);
    if (!count) throw new HttpError(400, 'Il doit rester au moins un gérant');
  }
  const { data, error } = await db
    .from('profiles')
    .update({ role })
    .eq('id', req.params.id)
    .select('id, email, first_name, last_name, role')
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Compte introuvable');
  res.json(data);
});
