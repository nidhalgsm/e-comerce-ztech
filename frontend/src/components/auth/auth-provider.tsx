'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { api } from '@/lib/api';
import { useFavorites } from '@/store/lists';
import type { ProductCard } from '@/lib/types';

interface AuthCtx {
  session: Session | null;
  loading: boolean;
  token?: string;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({ session: null, loading: true, signOut: async () => {} });
export const useAuth = () => useContext(Ctx);

/** Fusionne les favoris du navigateur avec ceux du compte à la connexion. */
async function syncFavorites(token: string) {
  const local = useFavorites.getState().ids;
  if (local.length) {
    await api('/me/favorites', { method: 'POST', token, body: JSON.stringify({ product_ids: local }) }).catch(
      () => {},
    );
  }
  const remote = await api<ProductCard[]>('/me/favorites', { token }).catch(() => null);
  if (remote) useFavorites.setState({ ids: [...new Set([...remote.map((p) => p.id), ...local])] });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setLoading(false);
      if (event === 'SIGNED_IN' && s) void syncFavorites(s.access_token);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Connecté : chaque ajout / retrait de favori est aussi enregistré dans le compte
  const token = session?.access_token;
  useEffect(() => {
    if (!token) return;
    return useFavorites.subscribe((state, prev) => {
      const added = state.ids.filter((id) => !prev.ids.includes(id));
      const removed = prev.ids.filter((id) => !state.ids.includes(id));
      if (added.length) {
        api('/me/favorites', { method: 'POST', token, body: JSON.stringify({ product_ids: added }) }).catch(
          () => {},
        );
      }
      removed.forEach((id) => api(`/me/favorites/${id}`, { method: 'DELETE', token }).catch(() => {}));
    });
  }, [token]);

  return (
    <Ctx.Provider
      value={{
        session,
        loading,
        token,
        signOut: async () => {
          await supabase().auth.signOut();
        },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
