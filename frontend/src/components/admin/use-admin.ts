'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';

export type Role = 'client' | 'employe' | 'gerant';
export interface AdminCtx {
  token: string;
  role: Role;
  userId: string;
  name: string;
  toast: (text: string, kind?: 'success' | 'error') => void;
}
export const AdminContext = createContext<AdminCtx | null>(null);

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin hors du back-office');
  const { token } = ctx;
  /** Appel de /api/admin/... avec le jeton de la personne connectée. */
  const call = useCallback(
    <T>(path: string, init: { method?: string; body?: unknown } = {}) =>
      api<T>(`/admin${path}`, {
        method: init.method,
        token,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      }),
    [token],
  );
  return { ...ctx, call };
}

export const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Erreur inattendue, réessayez');

/** Charge une ressource du back-office et permet de la recharger. */
/** `refreshOn` : événement temps réel qui recharge la ressource (« ztech:new-order », « ztech:new-message »). */
export function useAdminData<T>(path: string | null, refreshOn?: string | string[]) {
  const { call } = useAdmin();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const key = `${path}#${tick}`;
  const [doneKey, setDoneKey] = useState('');
  const loading = doneKey !== key;

  useEffect(() => {
    if (!path) return;
    let alive = true;
    const k = `${path}#${tick}`;
    call<T>(path)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError('');
      })
      .catch((e) => alive && setError(errorText(e)))
      .finally(() => alive && setDoneKey(k));
    return () => {
      alive = false;
    };
  }, [path, call, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const events = [refreshOn ?? []].flat().join('|');
  useEffect(() => {
    if (!events) return;
    const list = events.split('|');
    list.forEach((e) => window.addEventListener(e, reload));
    return () => list.forEach((e) => window.removeEventListener(e, reload));
  }, [events, reload]);
  return { data, setData, error, loading, reload };
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
}
