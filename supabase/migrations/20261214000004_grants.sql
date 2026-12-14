-- =====================================================================
-- Z.TECH — Migration 4 : droits d'accès des rôles Supabase
-- Les nouveaux projets Supabase ne donnent plus automatiquement les droits
-- sur les tables créées en SQL. Sans ce fichier : « permission denied ».
-- La sécurité ligne par ligne (RLS, migration 3) continue de filtrer.
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Backend (clé secrète) : accès complet
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Clients connectés : lecture + écriture, limitées par les règles RLS
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Visiteurs : lecture seule, limitée par les règles RLS
grant select on all tables in schema public to anon;

-- Mêmes droits pour les tables créées plus tard
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant select on tables to anon;

-- Fonctions utilisées par les règles RLS et le backend
grant execute on function public.my_role(), public.is_staff(), public.is_manager(), public.is_service_role(),
  public.setting(text) to anon, authenticated, service_role;
grant execute on function public.refresh_product_aggregates(uuid) to service_role, authenticated;
