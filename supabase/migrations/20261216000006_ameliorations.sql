-- =====================================================================
-- Z.TECH — Migration 6 : alertes de retour en stock, avis clients vérifiés,
-- accessoires compatibles, numéros de facture.
-- À exécuter une fois dans Supabase › SQL Editor (le fichier peut être relancé sans risque).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Accessoires compatibles : modèles de téléphones pour lesquels l'accessoire convient
-- (ex. {"Galaxy A56", "Galaxy A36"}). La fiche du téléphone affiche ces accessoires.
-- ---------------------------------------------------------------------
alter table public.products add column if not exists compatible_with text[] not null default '{}';
create index if not exists products_compatible_with_idx on public.products using gin (compatible_with);

-- Accessoires d'un produit : un modèle compatible doit correspondre exactement au nom du produit,
-- avec ou sans la marque et sans « 5G / 4G » (« Galaxy A56 » ↔ « Samsung Galaxy A56 5G »,
-- mais « iPhone 17 Pro » ne correspond pas à « iPhone 17 Pro Max »).
create or replace function public.model_key(p text)
returns text
language sql immutable as $$
  select trim(regexp_replace(regexp_replace(lower(extensions.unaccent(coalesce(p, ''))), '\s+', ' ', 'g'),
                             '\s(5g|4g|lte)$', ''))
$$;

create or replace function public.compatible_accessories(p_product_id uuid, p_limit int default 8)
returns setof public.products
language sql stable as $$
  with target as (
    select public.model_key(pr.name) as full_name,
           public.model_key(case when b.name is not null and lower(pr.name) like lower(b.name) || ' %'
                                 then substr(pr.name, length(b.name) + 2) else pr.name end) as model
    from public.products pr left join public.brands b on b.id = pr.brand_id
    where pr.id = p_product_id
  )
  select p.*
  from public.products p, target t
  where p.id <> p_product_id
    and p.status <> 'hidden'
    and cardinality(p.compatible_with) > 0
    and exists (
      select 1 from unnest(p.compatible_with) k
      where public.model_key(k) in (t.model, t.full_name)
    )
  order by (p.total_stock > 0) desc, p.sales_count desc, p.price_from
  limit p_limit
$$;

-- ---------------------------------------------------------------------
-- Alertes « Prévenez-moi » : produit épuisé ou en arrivage
-- ---------------------------------------------------------------------
do $$ begin
  create type public.alert_channel as enum ('whatsapp', 'email');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.alert_status as enum ('attente', 'prevenu', 'annule');
exception when duplicate_object then null; end $$;

create table if not exists public.stock_alerts (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  variant_id  uuid references public.product_variants (id) on delete set null,
  channel     public.alert_channel not null,
  contact     text not null,                 -- téléphone (8 chiffres) ou e-mail
  name        text,
  status      public.alert_status not null default 'attente',
  notified_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists stock_alerts_product_idx on public.stock_alerts (product_id, status);
create unique index if not exists stock_alerts_unique_waiting
  on public.stock_alerts (product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid), contact)
  where status = 'attente';

-- ---------------------------------------------------------------------
-- Avis clients : seulement pour un produit d'une commande livrée
-- ---------------------------------------------------------------------
do $$ begin
  create type public.review_status as enum ('en_attente', 'publie', 'masque');
exception when duplicate_object then null; end $$;

create table if not exists public.product_reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  order_id    uuid references public.orders (id) on delete set null,
  user_id     uuid references public.profiles (id) on delete set null,
  author_name text not null,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 1500),
  status      public.review_status not null default 'en_attente',
  reply       text,                          -- réponse de la boutique (facultative)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (product_id, order_id)
);
create index if not exists product_reviews_product_idx on public.product_reviews (product_id, status);

drop trigger if exists product_reviews_updated_at on public.product_reviews;
create trigger product_reviews_updated_at before update on public.product_reviews
  for each row execute function public.set_updated_at();

alter table public.products add column if not exists rating_avg   numeric(2,1);
alter table public.products add column if not exists rating_count int not null default 0;

create or replace function public.refresh_product_rating()
returns trigger
language plpgsql security definer set search_path = public as $$
declare v_id uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p set
    rating_count = s.n,
    rating_avg   = case when s.n > 0 then round(s.avg, 1) end
  from (
    select count(*)::int as n, avg(rating)::numeric as avg
    from public.product_reviews where product_id = v_id and status = 'publie'
  ) s
  where p.id = v_id;
  return null;
end $$;

drop trigger if exists product_reviews_rating on public.product_reviews;
create trigger product_reviews_rating after insert or update or delete on public.product_reviews
  for each row execute function public.refresh_product_rating();

-- ---------------------------------------------------------------------
-- Factures : numéro unique attribué à la première édition (FA-2026-000001)
-- ---------------------------------------------------------------------
create sequence if not exists public.invoice_number_seq;
alter table public.orders add column if not exists invoice_number text unique;
alter table public.orders add column if not exists invoiced_at timestamptz;

create or replace function public.ensure_invoice_number(p_order_id uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  select invoice_number into v from public.orders where id = p_order_id for update;
  if not found then raise exception 'Commande introuvable'; end if;
  if v is null then
    v := 'FA-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0');
    update public.orders set invoice_number = v, invoiced_at = now() where id = p_order_id;
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- Sécurité : tout passe par l'API (clé secrète). Lecture publique des avis publiés seulement.
-- ---------------------------------------------------------------------
alter table public.stock_alerts    enable row level security;
alter table public.product_reviews enable row level security;

drop policy if exists "avis publiés lisibles" on public.product_reviews;
create policy "avis publiés lisibles" on public.product_reviews for select using (status = 'publie');
drop policy if exists "équipe : alertes" on public.stock_alerts;
create policy "équipe : alertes" on public.stock_alerts for select using (public.is_staff());

grant all on public.stock_alerts, public.product_reviews to service_role;
grant select on public.product_reviews to anon, authenticated;
grant select on public.stock_alerts to authenticated;
grant usage, select on sequence public.invoice_number_seq to service_role;
grant execute on function public.compatible_accessories(uuid, int) to anon, authenticated, service_role;
grant execute on function public.model_key(text) to anon, authenticated, service_role;
grant execute on function public.ensure_invoice_number(uuid) to service_role;

-- Temps réel du back-office : nouvelles commandes et nouveaux messages (déjà fait en migration 3 ;
-- relancé sans erreur si la table est déjà publiée)
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null; end $$;
