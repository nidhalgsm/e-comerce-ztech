import type { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { db } from './supabase.js';
import { HttpError, fromDb, parse } from './http.js';
import type { Role } from './auth.js';

/** Autorise seulement certains rôles (après requireAuth). */
export const allow =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) throw new HttpError(403, 'Accès réservé au gérant');
    next();
  };

/** « Galaxy A56 5G » → « galaxy-a56-5g » */
export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(25),
});

export const range = (page: number, perPage: number) => [(page - 1) * perPage, page * perPage - 1] as const;

/** Routes CRUD simples : GET liste, POST, PATCH /:id, DELETE /:id. */
export function crud(
  router: Router,
  path: string,
  table: string,
  schema: z.ZodObject,
  opts: {
    order?: string;
    ascending?: boolean;
    select?: string;
    slugFrom?: string;
    idColumn?: string;
    check?: (body: Record<string, unknown>) => void;
  } = {},
) {
  const id = opts.idColumn ?? 'id';
  const withSlug = (body: Record<string, unknown>) =>
    opts.slugFrom && !body.slug && typeof body[opts.slugFrom] === 'string'
      ? { ...body, slug: slugify(body[opts.slugFrom] as string) }
      : body;

  router.get(path, async (_req, res) => {
    let q = db.from(table).select(opts.select ?? '*');
    if (opts.order) q = q.order(opts.order, { ascending: opts.ascending ?? true });
    const { data, error } = await q;
    if (error) fromDb(error);
    res.json(data);
  });
  router.post(path, async (req, res) => {
    const body = withSlug(parse(schema, req.body));
    opts.check?.(body);
    const { data, error } = await db
      .from(table)
      .insert(body)
      .select(opts.select ?? '*')
      .single();
    if (error) fromDb(error);
    res.status(201).json(data);
  });
  router.patch(`${path}/:id`, async (req, res) => {
    const body = parse(schema.partial(), req.body);
    opts.check?.(body);
    const { data, error } = await db
      .from(table)
      .update(body)
      .eq(id, req.params.id)
      .select(opts.select ?? '*')
      .maybeSingle();
    if (error) fromDb(error);
    if (!data) throw new HttpError(404, 'Élément introuvable');
    res.json(data);
  });
  router.delete(`${path}/:id`, async (req, res) => {
    const { error } = await db.from(table).delete().eq(id, req.params.id);
    if (error) fromDb(error);
    res.status(204).end();
  });
}
