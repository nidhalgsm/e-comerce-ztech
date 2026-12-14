'use client';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Client Supabase du navigateur : uniquement pour la connexion des clients (clé publique). */
export function supabase() {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://example.supabase.co',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? 'missing',
      { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } },
    );
  }
  return client;
}
