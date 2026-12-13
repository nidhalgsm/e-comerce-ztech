import type { NextFunction, Request, Response } from 'express';
import { db } from './supabase.js';
import { HttpError } from './http.js';

export type Role = 'client' | 'employe' | 'gerant';
export interface AuthUser {
  id: string;
  email?: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

async function userFromToken(req: Request): Promise<AuthUser | undefined> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return undefined;
  const { data, error } = await db.auth.getUser(header.slice(7));
  if (error || !data.user) return undefined;
  const { data: profile } = await db.from('profiles').select('role').eq('id', data.user.id).single();
  return { id: data.user.id, email: data.user.email, role: (profile?.role as Role) ?? 'client' };
}

/** Ajoute req.user si un jeton valide est envoyé (commande avec ou sans compte). */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  req.user = await userFromToken(req);
  next();
}

export function requireAuth(...roles: Role[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    req.user = await userFromToken(req);
    if (!req.user) throw new HttpError(401, 'Connexion requise');
    if (roles.length && !roles.includes(req.user.role)) throw new HttpError(403, 'Accès refusé');
    next();
  };
}
