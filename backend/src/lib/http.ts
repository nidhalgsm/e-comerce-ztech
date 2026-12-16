import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { Sentry } from '../instrument.js';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

/** Erreur Supabase/PostgREST → HttpError. Les `raise exception` de nos fonctions SQL (code P0001)
 *  sont des messages lisibles destinés au client (stock insuffisant, code promo invalide…). */
export function fromDb(error: { code?: string; message: string } | null): never {
  if (error?.code === 'P0001') throw new HttpError(400, error.message);
  if (error?.code === '23505')
    throw new HttpError(409, 'Cette valeur existe déjà (nom, slug, code ou référence)');
  if (error?.code === '23503')
    throw new HttpError(409, 'Élément lié introuvable, ou encore utilisé ailleurs');
  if (error?.code === '23514' || error?.code === '22P02') throw new HttpError(400, 'Valeur invalide');
  console.error('Erreur base de données :', error);
  Sentry.captureException(new Error(`Base de données : ${error?.message ?? 'erreur inconnue'}`), {
    extra: { code: error?.code },
  });
  throw new HttpError(500, 'Erreur du serveur, réessayez dans un instant');
}

/** Valide req.body / req.query avec un schéma Zod. */
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, 'Données invalides', z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

export function notFound(_req: Request, _res: Response) {
  throw new HttpError(404, 'Ressource introuvable');
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'JSON invalide' });
    return;
  }
  console.error(err);
  Sentry.captureException(err);
  res.status(500).json({ error: 'Erreur du serveur' });
}

/** Champ piège anti-robots : doit rester vide. */
export function assertHuman(body: unknown) {
  if (body && typeof body === 'object' && (body as Record<string, unknown>).website) {
    throw new HttpError(400, 'Requête refusée');
  }
}
