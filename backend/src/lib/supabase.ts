import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

/** Client Supabase avec la clé service_role : uniquement côté serveur. */
export const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
