-- =====================================================================
-- Z.TECH — Migration 5 : reconnaître le backend (clé secrète) dans les fonctions
-- Les nouvelles clés secrètes Supabase (sb_secret_…) ne portent pas toujours
-- le rôle dans le jeton : on lit aussi le rôle actif de la connexion.
-- =====================================================================
create or replace function public.is_service_role()
returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or coalesce(current_setting('role', true), '') = 'service_role'
$$;
