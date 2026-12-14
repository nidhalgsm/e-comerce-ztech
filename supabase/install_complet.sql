-- =====================================================================
-- Z.TECH — INSTALLATION COMPLÈTE (migrations 1 à 5 + seed)
-- Un seul fichier à copier-coller dans Supabase > SQL Editor > Run
-- =====================================================================

-- >>> supabase/migrations/20261213000001_schema.sql
-- =====================================================================
-- Z.TECH — Migration 1 : extensions, types et tables
-- À exécuter en premier (Supabase > SQL Editor, ou `supabase db push`)
-- =====================================================================

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm  with schema extensions;

-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
create type public.user_role      as enum ('client', 'employe', 'gerant');
create type public.product_status as enum ('active', 'arriving', 'hidden');
create type public.order_status   as enum ('nouvelle', 'confirmee', 'en_preparation', 'en_livraison', 'livree', 'annulee', 'retournee');
create type public.delivery_mode  as enum ('domicile', 'magasin');
create type public.payment_method as enum ('livraison', 'carte');
create type public.promo_type     as enum ('pourcentage', 'montant');
create type public.media_type     as enum ('image', 'video');
create type public.message_source as enum ('bulle', 'contact');
create type public.message_status as enum ('nouveau', 'traite');
create type public.stock_reason   as enum ('commande', 'annulation', 'reassort', 'correction', 'retour');

-- ---------------------------------------------------------------------
-- Utilitaire : updated_at automatique
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Profils (1 ligne par compte Supabase Auth)
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.user_role not null default 'client',
  first_name  text,
  last_name   text,
  phone       text,
  email       text,
  newsletter  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Gouvernorats (24) + frais de livraison par gouvernorat
-- ---------------------------------------------------------------------
create table public.governorates (
  id            smallint primary key,
  name          text not null unique,
  shipping_fee  numeric(10,3) check (shipping_fee >= 0),   -- null = frais par défaut (settings)
  delivery_days text,                                       -- ex. '48–72 h'
  is_active     boolean not null default true
);

-- ---------------------------------------------------------------------
-- Adresses des clients avec compte
-- ---------------------------------------------------------------------
create table public.addresses (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  label          text not null default 'Maison',
  first_name     text not null,
  last_name      text not null,
  phone          text not null,
  governorate_id smallint not null references public.governorates (id),
  city           text not null,
  address        text not null,
  postal_code    text,
  landmark       text,
  is_default     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index addresses_one_default on public.addresses (user_id) where is_default;

-- ---------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  parent_id    uuid references public.categories (id) on delete set null,
  name         text not null,
  slug         text not null unique,
  description  text,
  icon         text,             -- nom d'icône (lucide) ou chemin SVG
  image_url    text,             -- photo de la tuile (accueil)
  banner_url   text,             -- bannière (photo ou vidéo) de la page catégorie
  position     int  not null default 0,
  show_in_home boolean not null default false,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index categories_parent on public.categories (parent_id, position);

create table public.brands (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  slug       text not null unique,
  logo_url   text,
  position   int  not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  slug              text not null unique,
  brand_id          uuid references public.brands (id) on delete set null,
  category_id       uuid references public.categories (id) on delete set null,
  short_description text,
  description       text,
  specs             jsonb not null default '{}'::jsonb,  -- ex. {"Écran": "6,7\" AMOLED", "Batterie": "5000 mAh"}
  has_5g            boolean not null default false,
  status            public.product_status not null default 'active',
  is_new            boolean not null default false,
  is_featured       boolean not null default false,
  warranty          text,
  seo_title         text,
  seo_description   text,
  -- Champs calculés automatiquement (triggers) : ne pas modifier à la main
  price_from        numeric(10,3),
  compare_at_from   numeric(10,3),
  total_stock       int not null default 0,
  sales_count       int not null default 0,
  search_text       text,
  search_vector     tsvector,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index products_category on public.products (category_id);
create index products_brand    on public.products (brand_id);
create index products_status   on public.products (status);
create index products_search   on public.products using gin (search_vector);
create index products_trgm     on public.products using gin (search_text extensions.gin_trgm_ops);

create table public.product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url        text not null,
  alt        text,
  position   int  not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product on public.product_images (product_id, position);

create table public.product_variants (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references public.products (id) on delete cascade,
  sku              text unique,
  color_name       text,
  color_hex        text,
  storage_gb       int check (storage_gb > 0),
  ram_gb           int check (ram_gb > 0),
  price            numeric(10,3) not null check (price >= 0),
  compare_at_price numeric(10,3) check (compare_at_price >= 0),
  stock            int not null default 0 check (stock >= 0),
  is_default       boolean not null default false,
  is_active        boolean not null default true,
  position         int  not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index product_variants_product on public.product_variants (product_id, position);

-- ---------------------------------------------------------------------
-- Promotions
-- ---------------------------------------------------------------------
create table public.promo_codes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code = upper(code)),
  type        public.promo_type not null,
  value       numeric(10,3) not null check (value > 0),
  min_order   numeric(10,3) not null default 0,
  starts_at   timestamptz,
  ends_at     timestamptz,
  max_uses    int check (max_uses > 0),
  used_count  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Commandes
-- ---------------------------------------------------------------------
create sequence public.order_number_seq start 1;

create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  number          text not null unique
                  default ('ZT-' || lpad(nextval('public.order_number_seq')::text, 6, '0')),
  user_id         uuid references public.profiles (id) on delete set null,
  first_name      text not null,
  last_name       text not null,
  phone           text not null,
  phone2          text,
  email           text,
  delivery_mode   public.delivery_mode not null,
  governorate_id  smallint references public.governorates (id),
  city            text,
  address         text,
  postal_code     text,
  landmark        text,
  note            text,
  subtotal        numeric(10,3) not null check (subtotal >= 0),
  shipping_fee    numeric(10,3) not null default 0 check (shipping_fee >= 0),
  discount        numeric(10,3) not null default 0 check (discount >= 0),
  total           numeric(10,3) not null check (total >= 0),
  payment_method  public.payment_method not null default 'livraison',
  status          public.order_status not null default 'nouvelle',
  promo_code_id   uuid references public.promo_codes (id) on delete set null,
  stock_released  boolean not null default false,   -- stock remis après annulation / retour
  internal_note   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint orders_address_required check (
    delivery_mode = 'magasin'
    or (governorate_id is not null and city is not null and address is not null)
  )
);
create index orders_status  on public.orders (status, created_at desc);
create index orders_user    on public.orders (user_id, created_at desc);
create index orders_phone   on public.orders (phone);

create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  product_id    uuid references public.products (id) on delete set null,
  variant_id    uuid references public.product_variants (id) on delete set null,
  product_name  text not null,      -- copie au moment de la commande
  variant_label text,               -- ex. 'Noir · 8 Go · 256 Go'
  unit_price    numeric(10,3) not null check (unit_price >= 0),
  quantity      int not null check (quantity > 0),
  line_total    numeric(10,3) not null check (line_total >= 0)
);
create index order_items_order on public.order_items (order_id);

create table public.order_status_history (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  status     public.order_status not null,
  note       text,
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_status_history_order on public.order_status_history (order_id, created_at);

create table public.stock_movements (
  id         uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity   int not null check (quantity <> 0),   -- négatif = sortie, positif = entrée
  reason     public.stock_reason not null,
  order_id   uuid references public.orders (id) on delete set null,
  note       text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index stock_movements_variant on public.stock_movements (variant_id, created_at desc);

-- ---------------------------------------------------------------------
-- Favoris (clients avec compte)
-- ---------------------------------------------------------------------
create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------------------------------------------------------------------
-- Contenus du site
-- ---------------------------------------------------------------------
create table public.slides (
  id               uuid primary key default gen_random_uuid(),
  position         int not null default 0,
  media_type       public.media_type not null default 'image',
  media_url        text not null,
  mobile_media_url text,           -- version mobile (facultative)
  poster_url       text,           -- image d'attente pour une vidéo
  alt              text,
  link_url         text,
  is_active        boolean not null default true,
  starts_at        timestamptz,
  ends_at          timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.banners (
  id         uuid primary key default gen_random_uuid(),
  slot       text not null,          -- 'home_1', 'home_2', 'promos', …
  image_url  text not null,
  alt        text,
  link_url   text,
  position   int not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pages (
  slug       text primary key,       -- 'livraison-retours', 'garantie', 'cgv', 'confidentialite'
  title      text not null,
  content    text not null default '',   -- Markdown
  updated_at timestamptz not null default now()
);

create table public.faq (
  id         uuid primary key default gen_random_uuid(),
  question   text not null,
  answer     text not null,
  position   int  not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Messages (bulle de contact + formulaire) et newsletter
-- ---------------------------------------------------------------------
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  source     public.message_source not null,
  name       text,
  phone      text,
  email      text,
  subject    text,
  body       text not null check (length(body) between 1 and 3000),
  status     public.message_status not null default 'nouveau',
  handled_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index messages_status on public.messages (status, created_at desc);

create table public.newsletter_subscribers (
  id         uuid primary key default gen_random_uuid(),
  contact    text not null unique,   -- e-mail ou numéro WhatsApp
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Triggers updated_at
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','addresses','categories','brands','products','product_variants',
                           'promo_codes','orders','slides','banners','faq','messages']
  loop
    execute format('create trigger %I_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;
create trigger pages_updated_at before update on public.pages
  for each row execute function public.set_updated_at();
create trigger settings_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

-- >>> supabase/migrations/20261213000002_functions.sql
-- =====================================================================
-- Z.TECH — Migration 2 : fonctions et triggers
-- =====================================================================

-- ---------------------------------------------------------------------
-- Rôles : qui est employé / gérant ?
-- ---------------------------------------------------------------------
create or replace function public.my_role()
returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('employe', 'gerant') from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_manager()
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'gerant' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_service_role()
returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role'
      or coalesce(current_setting('role', true), '') = 'service_role'
$$;

-- ---------------------------------------------------------------------
-- Création automatique du profil à l'inscription
-- (prénom, nom, téléphone passés dans options.data au signUp)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, phone, first_name, last_name, newsletter)
  values (
    new.id,
    new.email,
    coalesce(new.phone, new.raw_user_meta_data ->> 'phone'),
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name',
    coalesce((new.raw_user_meta_data ->> 'newsletter')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un client ne peut pas changer son propre rôle
create or replace function public.protect_profile_role()
returns trigger
language plpgsql as $$
begin
  if new.role is distinct from old.role
     and current_user not in ('postgres', 'supabase_admin', 'service_role')  -- SQL Editor / backend
     and not public.is_service_role()
     and not public.is_manager() then
    raise exception 'Modification du rôle non autorisée';
  end if;
  return new;
end $$;

create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------------
-- Produits : prix « à partir de », stock total, texte de recherche
-- ---------------------------------------------------------------------
create or replace function public.refresh_product_aggregates(p_product_id uuid)
returns void
language sql as $$
  update public.products p set
    price_from      = c.price,
    compare_at_from = case when c.compare_at_price > c.price then c.compare_at_price end,
    total_stock     = coalesce((select sum(stock)::int from public.product_variants
                                where product_id = p_product_id and is_active), 0)
  from (select null::int as dummy) d
  left join lateral (
    select price, compare_at_price from public.product_variants
    where product_id = p_product_id and is_active
    order by price, position
    limit 1
  ) c on true
  where p.id = p_product_id
$$;

create or replace function public.product_variants_after_change()
returns trigger
language plpgsql as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.refresh_product_aggregates(old.product_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.product_id <> old.product_id) then
    perform public.refresh_product_aggregates(new.product_id);
  end if;
  return null;
end $$;

create trigger product_variants_aggregates
  after insert or update or delete on public.product_variants
  for each row execute function public.product_variants_after_change();

create or replace function public.products_build_search()
returns trigger
language plpgsql set search_path = public, extensions as $$
declare
  v_brand text;
  v_cat   text;
begin
  select name into v_brand from public.brands where id = new.brand_id;
  select name into v_cat   from public.categories where id = new.category_id;
  new.search_text := lower(extensions.unaccent(concat_ws(' ', new.name, v_brand, v_cat)));
  new.search_vector :=
       setweight(to_tsvector('simple', lower(extensions.unaccent(coalesce(new.name, '')))), 'A')
    || setweight(to_tsvector('simple', lower(extensions.unaccent(coalesce(v_brand, '')))), 'A')
    || setweight(to_tsvector('simple', lower(extensions.unaccent(coalesce(v_cat, '')))), 'B')
    || setweight(to_tsvector('simple', lower(extensions.unaccent(coalesce(new.short_description, '')))), 'C')
    || setweight(to_tsvector('simple', lower(extensions.unaccent(coalesce(new.specs::text, '')))), 'D');
  return new;
end $$;

create trigger products_search
  before insert or update of name, brand_id, category_id, short_description, specs
  on public.products
  for each row execute function public.products_build_search();

-- Si une marque ou une catégorie est renommée, on recalcule la recherche des produits liés
create or replace function public.touch_products_search()
returns trigger
language plpgsql as $$
begin
  if new.name is distinct from old.name then
    if tg_table_name = 'brands' then
      update public.products set name = name where brand_id = new.id;
    else
      update public.products set name = name where category_id = new.id;
    end if;
  end if;
  return null;
end $$;

create trigger brands_touch_search after update on public.brands
  for each row execute function public.touch_products_search();
create trigger categories_touch_search after update on public.categories
  for each row execute function public.touch_products_search();

-- ---------------------------------------------------------------------
-- Paramètres utiles
-- ---------------------------------------------------------------------
create or replace function public.setting(p_key text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select value from public.settings where key = p_key
$$;

-- Frais de livraison pour un gouvernorat (ou par défaut)
create or replace function public.shipping_fee_for(p_mode public.delivery_mode, p_governorate smallint, p_subtotal numeric)
returns numeric
language plpgsql stable security definer set search_path = public as $$
declare
  v_default  numeric := coalesce((public.setting('shipping') ->> 'default_fee')::numeric, 0);
  v_free_min numeric := (public.setting('shipping') ->> 'free_from')::numeric;
  v_fee      numeric;
begin
  if p_mode = 'magasin' then
    return 0;
  end if;
  if v_free_min is not null and p_subtotal >= v_free_min then
    return 0;
  end if;
  select shipping_fee into v_fee from public.governorates where id = p_governorate;
  return coalesce(v_fee, v_default);
end $$;

-- ---------------------------------------------------------------------
-- Code promo : vérification et calcul de la remise
-- ---------------------------------------------------------------------
create or replace function public.check_promo_code(p_code text, p_subtotal numeric)
returns table (promo_id uuid, discount numeric, message text)
language plpgsql stable security definer set search_path = public as $$
declare
  r public.promo_codes;
begin
  select * into r from public.promo_codes where code = upper(trim(p_code));
  if not found or not r.is_active then
    return query select null::uuid, 0::numeric, 'Code promo invalide';
    return;
  end if;
  if r.starts_at is not null and now() < r.starts_at then
    return query select null::uuid, 0::numeric, 'Ce code n''est pas encore valable';
    return;
  end if;
  if r.ends_at is not null and now() > r.ends_at then
    return query select null::uuid, 0::numeric, 'Ce code a expiré';
    return;
  end if;
  if r.max_uses is not null and r.used_count >= r.max_uses then
    return query select null::uuid, 0::numeric, 'Ce code a atteint sa limite d''utilisation';
    return;
  end if;
  if p_subtotal < r.min_order then
    return query select null::uuid, 0::numeric, format('Commande minimum : %s DT', r.min_order);
    return;
  end if;
  return query select r.id,
    round(least(p_subtotal,
      case when r.type = 'pourcentage' then p_subtotal * r.value / 100 else r.value end), 3),
    'Code appliqué';
end $$;

-- ---------------------------------------------------------------------
-- Création d'une commande (appelée par le backend avec la clé service_role)
--
-- p_customer : {"first_name","last_name","phone","phone2","email","delivery_mode",
--               "governorate_id","city","address","postal_code","landmark","note","user_id"}
-- p_items    : [{"variant_id": "...", "quantity": 1}, ...]
-- Le prix, les frais et le total sont TOUJOURS recalculés ici.
-- Le stock est réservé (décrémenté) dès la commande ; il est rendu si la commande
-- est annulée ou retournée (voir set_order_status).
-- ---------------------------------------------------------------------
create or replace function public.create_order(p_customer jsonb, p_items jsonb, p_promo_code text default null)
returns table (order_id uuid, order_number text, total numeric)
language plpgsql security definer set search_path = public as $$
declare
  v_allow_preorder boolean := coalesce((public.setting('orders') ->> 'allow_preorder')::boolean, false);
  v_mode     public.delivery_mode := (p_customer ->> 'delivery_mode')::public.delivery_mode;
  v_gov      smallint := nullif(p_customer ->> 'governorate_id', '')::smallint;
  v_order_id uuid;
  v_number   text;
  v_subtotal numeric := 0;
  v_shipping numeric;
  v_discount numeric := 0;
  v_promo_id uuid;
  v_msg      text;
  it         record;
  v          record;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Le panier est vide';
  end if;
  if coalesce(trim(p_customer ->> 'first_name'), '') = '' or coalesce(trim(p_customer ->> 'last_name'), '') = '' then
    raise exception 'Nom et prénom obligatoires';
  end if;
  if regexp_replace(coalesce(p_customer ->> 'phone', ''), '[^0-9]', '', 'g') !~ '^(216)?[2-9][0-9]{7}$' then
    raise exception 'Numéro de téléphone invalide';
  end if;
  if v_mode = 'domicile' and (v_gov is null
      or coalesce(trim(p_customer ->> 'city'), '') = ''
      or coalesce(trim(p_customer ->> 'address'), '') = '') then
    raise exception 'Adresse de livraison incomplète';
  end if;

  -- Commande vide pour obtenir l'id et le numéro
  insert into public.orders (user_id, first_name, last_name, phone, phone2, email, delivery_mode,
                             governorate_id, city, address, postal_code, landmark, note,
                             subtotal, shipping_fee, discount, total)
  values (nullif(p_customer ->> 'user_id', '')::uuid,
          trim(p_customer ->> 'first_name'), trim(p_customer ->> 'last_name'),
          trim(p_customer ->> 'phone'), nullif(trim(p_customer ->> 'phone2'), ''),
          nullif(lower(trim(p_customer ->> 'email')), ''), v_mode,
          case when v_mode = 'domicile' then v_gov end,
          case when v_mode = 'domicile' then trim(p_customer ->> 'city') end,
          case when v_mode = 'domicile' then trim(p_customer ->> 'address') end,
          nullif(trim(p_customer ->> 'postal_code'), ''),
          nullif(trim(p_customer ->> 'landmark'), ''),
          nullif(trim(p_customer ->> 'note'), ''),
          0, 0, 0, 0)
  returning id, number into v_order_id, v_number;

  -- Lignes : regroupées par variante, verrouillées pour éviter la survente
  for it in
    select (e ->> 'variant_id')::uuid as variant_id, sum((e ->> 'quantity')::int) as qty
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    if it.qty is null or it.qty < 1 or it.qty > 20 then
      raise exception 'Quantité invalide';
    end if;

    select pv.id, pv.price, pv.stock, pv.is_active, pv.color_name, pv.storage_gb, pv.ram_gb,
           p.id as product_id, p.name as product_name, p.status
      into v
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
     where pv.id = it.variant_id
     for update of pv;

    if not found or not v.is_active or v.status = 'hidden' then
      raise exception 'Un produit du panier n''est plus disponible';
    end if;
    if v.status = 'arriving' and not v_allow_preorder then
      raise exception '« % » est en arrivage et ne peut pas encore être commandé', v.product_name;
    end if;
    if v.status = 'active' and v.stock < it.qty then
      raise exception 'Stock insuffisant pour « % » (reste %)', v.product_name, v.stock;
    end if;

    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_label,
                                    unit_price, quantity, line_total)
    values (v_order_id, v.product_id, v.id, v.product_name,
            nullif(concat_ws(' · ', v.color_name,
                   case when v.ram_gb is not null then v.ram_gb || ' Go' end,
                   case when v.storage_gb is not null then v.storage_gb || ' Go' end), ''),
            v.price, it.qty, v.price * it.qty);

    v_subtotal := v_subtotal + v.price * it.qty;

    if v.status = 'active' then
      update public.product_variants set stock = stock - it.qty where id = v.id;
      insert into public.stock_movements (variant_id, quantity, reason, order_id)
      values (v.id, -it.qty, 'commande', v_order_id);
    end if;

    update public.products set sales_count = sales_count + it.qty where id = v.product_id;
  end loop;

  -- Code promo
  if coalesce(trim(p_promo_code), '') <> '' then
    select c.promo_id, c.discount, c.message into v_promo_id, v_discount, v_msg
      from public.check_promo_code(p_promo_code, v_subtotal) c;
    if v_promo_id is null then
      raise exception '%', v_msg;
    end if;
    update public.promo_codes set used_count = used_count + 1 where id = v_promo_id;
  end if;

  v_shipping := public.shipping_fee_for(v_mode, v_gov, v_subtotal - v_discount);

  update public.orders o set
    subtotal      = v_subtotal,
    discount      = v_discount,
    shipping_fee  = v_shipping,
    total         = greatest(v_subtotal - v_discount, 0) + v_shipping,
    promo_code_id = v_promo_id
  where o.id = v_order_id;

  insert into public.order_status_history (order_id, status, note)
  values (v_order_id, 'nouvelle', 'Commande passée sur le site');

  return query select v_order_id, v_number, greatest(v_subtotal - v_discount, 0) + v_shipping;
end $$;

-- ---------------------------------------------------------------------
-- Changement de statut (back-office) — remet le stock si annulée / retournée
-- ---------------------------------------------------------------------
create or replace function public.set_order_status(p_order_id uuid, p_status public.order_status,
                                                   p_note text default null, p_actor uuid default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  o     public.orders;
  it    record;
  actor uuid := coalesce(p_actor, auth.uid());
begin
  if not public.is_service_role() and not public.is_staff() then
    raise exception 'Accès refusé';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Commande introuvable';
  end if;
  if o.status = p_status then
    return;
  end if;
  if o.status in ('annulee', 'retournee') then
    raise exception 'Cette commande est déjà clôturée';
  end if;

  update public.orders set status = p_status where id = p_order_id;
  insert into public.order_status_history (order_id, status, note, changed_by)
  values (p_order_id, p_status, p_note, actor);

  if p_status in ('annulee', 'retournee') and not o.stock_released then
    for it in
      select sm.variant_id, -sm.quantity as qty
      from public.stock_movements sm
      where sm.order_id = p_order_id and sm.reason = 'commande'
    loop
      update public.product_variants set stock = stock + it.qty where id = it.variant_id;
      insert into public.stock_movements (variant_id, quantity, reason, order_id, created_by)
      values (it.variant_id, it.qty,
              case when p_status = 'annulee' then 'annulation' else 'retour' end::public.stock_reason,
              p_order_id, actor);
    end loop;
    update public.products p set sales_count = greatest(sales_count - x.qty, 0)
      from (select product_id, sum(quantity) as qty from public.order_items
            where order_id = p_order_id group by product_id) x
     where p.id = x.product_id;
    update public.orders set stock_released = true where id = p_order_id;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Ajustement manuel du stock (réassort, correction)
-- ---------------------------------------------------------------------
create or replace function public.adjust_stock(p_variant_id uuid, p_quantity int,
                                               p_reason public.stock_reason default 'reassort',
                                               p_note text default null, p_actor uuid default null)
returns int
language plpgsql security definer set search_path = public as $$
declare
  v_stock int;
begin
  if not public.is_service_role() and not public.is_manager() then
    raise exception 'Accès refusé';
  end if;
  if p_quantity = 0 then
    raise exception 'Quantité nulle';
  end if;
  update public.product_variants set stock = stock + p_quantity
   where id = p_variant_id
   returning stock into v_stock;
  if not found then
    raise exception 'Variante introuvable';
  end if;
  insert into public.stock_movements (variant_id, quantity, reason, note, created_by)
  values (p_variant_id, p_quantity, p_reason, p_note, coalesce(p_actor, auth.uid()));
  return v_stock;
end $$;

-- ---------------------------------------------------------------------
-- Suivi de commande sans compte : numéro + téléphone
-- ---------------------------------------------------------------------
create or replace function public.track_order(p_number text, p_phone text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  o public.orders;
begin
  select * into o from public.orders
   where number = upper(trim(p_number))
     and right(regexp_replace(phone, '[^0-9]', '', 'g'), 8)
       = right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 8);
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'number', o.number,
    'status', o.status,
    'created_at', o.created_at,
    'delivery_mode', o.delivery_mode,
    'total', o.total,
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
                 'name', product_name, 'variant', variant_label, 'quantity', quantity,
                 'unit_price', unit_price)), '[]'::jsonb)
              from public.order_items where order_id = o.id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('status', status, 'at', created_at)
                 order by created_at), '[]'::jsonb)
                from public.order_status_history where order_id = o.id)
  );
end $$;

-- ---------------------------------------------------------------------
-- Recherche + filtres + tri + pagination (page Catégorie / Recherche)
-- p_sort : 'pertinence' | 'prix_asc' | 'prix_desc' | 'nouveautes' | 'ventes'
-- p_availability : null | 'en_stock' | 'en_arrivage'
-- ---------------------------------------------------------------------
create or replace function public.search_products(
  p_query        text    default null,
  p_category     text    default null,   -- slug (inclut les sous-catégories)
  p_brands       text[]  default null,   -- slugs
  p_price_min    numeric default null,
  p_price_max    numeric default null,
  p_storage      int[]   default null,
  p_ram          int[]   default null,
  p_colors       text[]  default null,
  p_availability text    default null,
  p_5g           boolean default null,
  p_promo_only   boolean default false,
  p_sort         text    default 'pertinence',
  p_limit        int     default 12,
  p_offset       int     default 0
)
returns table (
  id uuid, name text, slug text, brand_name text, brand_slug text, category_name text,
  price_from numeric, compare_at_from numeric, status public.product_status, total_stock int,
  image_url text, rank real, total_count bigint
)
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  v_q   text := nullif(lower(extensions.unaccent(trim(coalesce(p_query, '')))), '');
  v_tsq tsquery;
begin
  if v_q is not null then
    v_tsq := (select to_tsquery('simple', string_agg(w || ':*', ' & '))
              from regexp_split_to_table(regexp_replace(v_q, '[^a-z0-9 ]', ' ', 'g'), '\s+') w
              where w <> '');
  end if;

  return query
  with recursive cat_tree as (
    select c.id from public.categories c where c.slug = p_category
    union all
    select c.id from public.categories c join cat_tree t on c.parent_id = t.id
  ),
  base as (
    select p.*,
           b.name as b_name, b.slug as b_slug, c.name as c_name,
           case when v_q is null then 0::real
                else greatest(coalesce(ts_rank(p.search_vector, v_tsq), 0),
                              extensions.word_similarity(v_q, p.search_text)) end as r
    from public.products p
    left join public.brands b on b.id = p.brand_id
    left join public.categories c on c.id = p.category_id
    where p.status <> 'hidden'
      and (p_category is null or p.category_id in (select t.id from cat_tree t))
      and (p_brands is null or b.slug = any (p_brands))
      and (p_price_min is null or p.price_from >= p_price_min)
      and (p_price_max is null or p.price_from <= p_price_max)
      and (p_5g is null or p.has_5g = p_5g)
      and (not p_promo_only or p.compare_at_from is not null)
      and (p_availability is null
           or (p_availability = 'en_stock' and p.status = 'active' and p.total_stock > 0)
           or (p_availability = 'en_arrivage' and p.status = 'arriving'))
      and (p_storage is null or exists (select 1 from public.product_variants v
             where v.product_id = p.id and v.is_active and v.storage_gb = any (p_storage)))
      and (p_ram is null or exists (select 1 from public.product_variants v
             where v.product_id = p.id and v.is_active and v.ram_gb = any (p_ram)))
      and (p_colors is null or exists (select 1 from public.product_variants v
             where v.product_id = p.id and v.is_active and lower(v.color_name) = any (
               select lower(x) from unnest(p_colors) x)))
      and (v_q is null
           or (v_tsq is not null and p.search_vector @@ v_tsq)
           or extensions.word_similarity(v_q, p.search_text) > 0.45)
  )
  select bs.id, bs.name, bs.slug, bs.b_name, bs.b_slug, bs.c_name,
         bs.price_from, bs.compare_at_from, bs.status, bs.total_stock,
         (select pi.url from public.product_images pi where pi.product_id = bs.id
           order by pi.position limit 1),
         bs.r,
         count(*) over ()
  from base bs
  order by
    case when p_sort = 'prix_asc'  then bs.price_from end asc nulls last,
    case when p_sort = 'prix_desc' then bs.price_from end desc nulls last,
    case when p_sort = 'ventes'    then bs.sales_count end desc,
    case when p_sort = 'nouveautes' then bs.created_at end desc,
    bs.r desc,
    bs.is_featured desc,
    (bs.status = 'active' and bs.total_stock > 0) desc,
    bs.created_at desc
  limit greatest(least(p_limit, 48), 1)
  offset greatest(p_offset, 0);
end $$;

-- Valeurs disponibles pour les filtres d'une catégorie (marques, stockage, RAM, couleurs, prix)
create or replace function public.category_filters(p_category text default null)
returns jsonb
language sql stable security definer set search_path = public as $$
  with recursive cat_tree as (
    select c.id from public.categories c where c.slug = p_category
    union all
    select c.id from public.categories c join cat_tree t on c.parent_id = t.id
  ),
  prods as (
    select p.* from public.products p
    where p.status <> 'hidden'
      and (p_category is null or p.category_id in (select id from cat_tree))
  ),
  vars as (
    select v.* from public.product_variants v join prods p on p.id = v.product_id where v.is_active
  )
  select jsonb_build_object(
    'brands',  (select coalesce(jsonb_agg(jsonb_build_object('slug', b.slug, 'name', b.name, 'count', x.n)
                  order by b.position, b.name), '[]'::jsonb)
                from (select brand_id, count(*) n from prods group by brand_id) x
                join public.brands b on b.id = x.brand_id),
    'storage', (select coalesce(jsonb_agg(distinct storage_gb order by storage_gb), '[]'::jsonb) from vars where storage_gb is not null),
    'ram',     (select coalesce(jsonb_agg(distinct ram_gb order by ram_gb), '[]'::jsonb) from vars where ram_gb is not null),
    'colors',  (select coalesce(jsonb_agg(distinct jsonb_build_object('name', color_name, 'hex', color_hex)), '[]'::jsonb)
                from vars where color_name is not null),
    'price',   (select jsonb_build_object('min', min(price_from), 'max', max(price_from)) from prods),
    'in_stock', (select count(*) from prods where status = 'active' and total_stock > 0),
    'arriving', (select count(*) from prods where status = 'arriving')
  )
$$;

-- >>> supabase/migrations/20261213000003_security.sql
-- =====================================================================
-- Z.TECH — Migration 3 : sécurité (RLS), droits, stockage, temps réel
-- =====================================================================

-- ---------------------------------------------------------------------
-- RLS activée partout
-- ---------------------------------------------------------------------
alter table public.profiles               enable row level security;
alter table public.governorates           enable row level security;
alter table public.addresses              enable row level security;
alter table public.categories             enable row level security;
alter table public.brands                 enable row level security;
alter table public.products               enable row level security;
alter table public.product_images         enable row level security;
alter table public.product_variants       enable row level security;
alter table public.promo_codes            enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.order_status_history   enable row level security;
alter table public.stock_movements        enable row level security;
alter table public.favorites              enable row level security;
alter table public.slides                 enable row level security;
alter table public.banners                enable row level security;
alter table public.pages                  enable row level security;
alter table public.faq                    enable row level security;
alter table public.settings               enable row level security;
alter table public.messages               enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- ---------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------
create policy "profil : lecture soi-même ou équipe" on public.profiles
  for select using (id = auth.uid() or public.is_staff());
create policy "profil : modification soi-même" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profil : gestion par le gérant" on public.profiles
  for update using (public.is_manager()) with check (public.is_manager());

-- ---------------------------------------------------------------------
-- Adresses
-- ---------------------------------------------------------------------
create policy "adresses : le client gère les siennes" on public.addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "adresses : lecture équipe" on public.addresses
  for select using (public.is_staff());

-- ---------------------------------------------------------------------
-- Catalogue et contenus : lecture publique, gestion par le gérant
-- ---------------------------------------------------------------------
create policy "gouvernorats : lecture publique" on public.governorates
  for select using (true);
create policy "gouvernorats : gestion" on public.governorates
  for all using (public.is_manager()) with check (public.is_manager());

create policy "catégories : lecture publique" on public.categories
  for select using (is_active or public.is_staff());
create policy "catégories : gestion" on public.categories
  for all using (public.is_manager()) with check (public.is_manager());

create policy "marques : lecture publique" on public.brands
  for select using (is_active or public.is_staff());
create policy "marques : gestion" on public.brands
  for all using (public.is_manager()) with check (public.is_manager());

create policy "produits : lecture publique" on public.products
  for select using (status <> 'hidden' or public.is_staff());
create policy "produits : gestion" on public.products
  for all using (public.is_manager()) with check (public.is_manager());

create policy "photos : lecture publique" on public.product_images
  for select using (exists (select 1 from public.products p
                            where p.id = product_id and (p.status <> 'hidden' or public.is_staff())));
create policy "photos : gestion" on public.product_images
  for all using (public.is_manager()) with check (public.is_manager());

create policy "variantes : lecture publique" on public.product_variants
  for select using (public.is_staff() or (is_active and exists (
                     select 1 from public.products p where p.id = product_id and p.status <> 'hidden')));
create policy "variantes : gestion" on public.product_variants
  for all using (public.is_manager()) with check (public.is_manager());

create policy "slides : lecture publique" on public.slides
  for select using (public.is_staff() or (is_active
                     and (starts_at is null or starts_at <= now())
                     and (ends_at is null or ends_at > now())));
create policy "slides : gestion" on public.slides
  for all using (public.is_manager()) with check (public.is_manager());

create policy "bannières : lecture publique" on public.banners
  for select using (is_active or public.is_staff());
create policy "bannières : gestion" on public.banners
  for all using (public.is_manager()) with check (public.is_manager());

create policy "pages : lecture publique" on public.pages
  for select using (true);
create policy "pages : gestion" on public.pages
  for all using (public.is_manager()) with check (public.is_manager());

create policy "faq : lecture publique" on public.faq
  for select using (is_active or public.is_staff());
create policy "faq : gestion" on public.faq
  for all using (public.is_manager()) with check (public.is_manager());

create policy "paramètres : lecture publique" on public.settings
  for select using (true);
create policy "paramètres : gestion" on public.settings
  for all using (public.is_manager()) with check (public.is_manager());

-- Codes promo : jamais lisibles par le public (vérifiés via check_promo_code)
create policy "promos : gestion" on public.promo_codes
  for all using (public.is_manager()) with check (public.is_manager());

-- ---------------------------------------------------------------------
-- Commandes : créées uniquement par le backend (create_order)
-- ---------------------------------------------------------------------
create policy "commandes : lecture client ou équipe" on public.orders
  for select using (user_id = auth.uid() or public.is_staff());
create policy "commandes : modification équipe" on public.orders
  for update using (public.is_staff()) with check (public.is_staff());

create policy "lignes : lecture si commande visible" on public.order_items
  for select using (exists (select 1 from public.orders o where o.id = order_id
                            and (o.user_id = auth.uid() or public.is_staff())));

create policy "historique : lecture si commande visible" on public.order_status_history
  for select using (exists (select 1 from public.orders o where o.id = order_id
                            and (o.user_id = auth.uid() or public.is_staff())));

create policy "mouvements de stock : lecture équipe" on public.stock_movements
  for select using (public.is_staff());

-- ---------------------------------------------------------------------
-- Favoris
-- ---------------------------------------------------------------------
create policy "favoris : le client gère les siens" on public.favorites
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Messages et newsletter : écrits par le backend, lus par l'équipe
-- ---------------------------------------------------------------------
create policy "messages : équipe" on public.messages
  for select using (public.is_staff());
create policy "messages : traitement équipe" on public.messages
  for update using (public.is_staff()) with check (public.is_staff());

create policy "newsletter : gérant" on public.newsletter_subscribers
  for select using (public.is_manager());

-- ---------------------------------------------------------------------
-- Droits d'exécution des fonctions
-- (create_order, adjust_stock… : réservées au backend / à l'équipe)
-- ---------------------------------------------------------------------
revoke execute on function public.create_order(jsonb, jsonb, text) from public, anon, authenticated;
grant  execute on function public.create_order(jsonb, jsonb, text) to service_role;

revoke execute on function public.set_order_status(uuid, public.order_status, text, uuid) from public, anon;
grant  execute on function public.set_order_status(uuid, public.order_status, text, uuid) to authenticated, service_role;

revoke execute on function public.adjust_stock(uuid, int, public.stock_reason, text, uuid) from public, anon;
grant  execute on function public.adjust_stock(uuid, int, public.stock_reason, text, uuid) to authenticated, service_role;

revoke execute on function public.check_promo_code(text, numeric) from public, anon, authenticated;
grant  execute on function public.check_promo_code(text, numeric) to service_role;

revoke execute on function public.track_order(text, text) from public, anon, authenticated;
grant  execute on function public.track_order(text, text) to service_role;

grant execute on function public.search_products(text, text, text[], numeric, numeric, int[], int[], text[], text, boolean, boolean, text, int, int)
  to anon, authenticated, service_role;
grant execute on function public.category_filters(text) to anon, authenticated, service_role;
grant execute on function public.shipping_fee_for(public.delivery_mode, smallint, numeric) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- Stockage des fichiers (Supabase Storage)
--   products : photos des produits
--   media    : slider (images + vidéos), bannières, catégories, logos
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('products', 'products', true, 5242880,
   array['image/webp', 'image/jpeg', 'image/png', 'image/avif']),
  ('media', 'media', true, 26214400,
   array['image/webp', 'image/jpeg', 'image/png', 'image/avif', 'image/svg+xml', 'video/mp4', 'video/webm'])
on conflict (id) do nothing;

drop policy if exists "fichiers : envoi par le gérant" on storage.objects;
create policy "fichiers : envoi par le gérant" on storage.objects
  for insert with check (bucket_id in ('products', 'media') and public.is_manager());
drop policy if exists "fichiers : modification par le gérant" on storage.objects;
create policy "fichiers : modification par le gérant" on storage.objects
  for update using (bucket_id in ('products', 'media') and public.is_manager());
drop policy if exists "fichiers : suppression par le gérant" on storage.objects;
create policy "fichiers : suppression par le gérant" on storage.objects
  for delete using (bucket_id in ('products', 'media') and public.is_manager());

-- ---------------------------------------------------------------------
-- Temps réel : nouvelles commandes et nouveaux messages dans le back-office
-- ---------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.orders, public.messages;
exception when duplicate_object then null;
end $$;

-- >>> supabase/migrations/20261214000004_grants.sql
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

-- >>> supabase/migrations/20261214000005_service_role_check.sql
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

-- >>> supabase/seed.sql
-- =====================================================================
-- Z.TECH — Données de départ (à exécuter après les 3 migrations)
-- Gouvernorats, paramètres, catégories, marques, pages, FAQ.
-- Les valeurs entre [ ] sont à remplacer par les vraies informations.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 24 gouvernorats (frais = null → frais par défaut des paramètres)
-- ---------------------------------------------------------------------
insert into public.governorates (id, name) values
  (1, 'Ariana'), (2, 'Béja'), (3, 'Ben Arous'), (4, 'Bizerte'), (5, 'Gabès'), (6, 'Gafsa'),
  (7, 'Jendouba'), (8, 'Kairouan'), (9, 'Kasserine'), (10, 'Kébili'), (11, 'Le Kef'), (12, 'Mahdia'),
  (13, 'La Manouba'), (14, 'Médenine'), (15, 'Monastir'), (16, 'Nabeul'), (17, 'Sfax'),
  (18, 'Sidi Bouzid'), (19, 'Siliana'), (20, 'Sousse'), (21, 'Tataouine'), (22, 'Tozeur'),
  (23, 'Tunis'), (24, 'Zaghouan')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Paramètres (modifiables dans le back-office)
-- ---------------------------------------------------------------------
insert into public.settings (key, value) values
  ('store', jsonb_build_object(
      'name', 'Z.TECH',
      'phone', '[VOTRE NUMÉRO]',
      'whatsapp', '[NUMÉRO WHATSAPP, ex. 21698000000]',
      'email', '[E-MAIL]',
      'address', '[ADRESSE DU MAGASIN]',
      'hours', '[HORAIRES]',
      'map_url', null)),
  ('shipping', jsonb_build_object(
      'default_fee', 0,            -- [FRAIS DE LIVRAISON PAR DÉFAUT, en DT]
      'free_from', null,           -- livraison offerte à partir de … DT (null = jamais)
      'delay_grand_tunis', '[DÉLAI GRAND TUNIS]',
      'delay_other', '[DÉLAI AUTRES GOUVERNORATS]',
      'store_pickup', true)),
  ('orders', jsonb_build_object(
      'allow_preorder', false,     -- autoriser la commande des produits « En arrivage »
      'notify_email', '[E-MAIL QUI REÇOIT LES NOUVELLES COMMANDES]')),
  ('social', jsonb_build_object(
      'facebook', null, 'instagram', null, 'tiktok', null)),
  ('home', jsonb_build_object(
      'slider_autoplay_seconds', 5))
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Catégories et sous-catégories (menu « Toutes les catégories »)
-- ---------------------------------------------------------------------
insert into public.categories (name, slug, icon, position, show_in_home) values
  ('Smartphones',          'smartphones',        'smartphone', 1, true),
  ('Tablettes',            'tablettes',          'tablet',     2, true),
  ('Montres connectées',   'montres-connectees', 'watch',      3, true),
  ('Audio',                'audio',              'headphones', 4, true),
  ('Charge & câbles',      'charge-cables',      'zap',        5, true),
  ('Coques & protection',  'coques-protection',  'shield',     6, true),
  ('Supports & voiture',   'supports-voiture',   'car',        7, false),
  ('Stockage',             'stockage',           'hard-drive', 8, false),
  ('Gaming mobile',        'gaming-mobile',      'gamepad-2',  9, false)
on conflict (slug) do nothing;

with sub(parent_slug, name, slug, position) as (values
  ('tablettes', 'iPad', 'ipad', 1),
  ('tablettes', 'Tablettes Android', 'tablettes-android', 2),
  ('tablettes', 'Tablettes enfants', 'tablettes-enfants', 3),
  ('tablettes', 'Accessoires tablette', 'accessoires-tablette', 4),
  ('montres-connectees', 'Montres connectées', 'montres', 1),
  ('montres-connectees', 'Bracelets connectés', 'bracelets-connectes', 2),
  ('montres-connectees', 'Accessoires montre', 'accessoires-montre', 3),
  ('audio', 'Écouteurs sans fil', 'ecouteurs-sans-fil', 1),
  ('audio', 'Écouteurs filaires', 'ecouteurs-filaires', 2),
  ('audio', 'Casques', 'casques', 3),
  ('audio', 'Enceintes Bluetooth', 'enceintes-bluetooth', 4),
  ('charge-cables', 'Chargeurs secteur', 'chargeurs-secteur', 1),
  ('charge-cables', 'Chargeurs sans fil', 'chargeurs-sans-fil', 2),
  ('charge-cables', 'Chargeurs voiture', 'chargeurs-voiture', 3),
  ('charge-cables', 'Câbles', 'cables', 4),
  ('charge-cables', 'Batteries externes', 'batteries-externes', 5),
  ('coques-protection', 'Coques', 'coques', 1),
  ('coques-protection', 'Verres trempés', 'verres-trempes', 2),
  ('coques-protection', 'Protections caméra', 'protections-camera', 3),
  ('supports-voiture', 'Supports voiture', 'supports-telephone-voiture', 1),
  ('supports-voiture', 'Trépieds & perches selfie', 'trepieds-perches', 2),
  ('supports-voiture', 'Stabilisateurs', 'stabilisateurs', 3),
  ('stockage', 'Cartes microSD', 'cartes-microsd', 1),
  ('stockage', 'Clés USB', 'cles-usb', 2),
  ('gaming-mobile', 'Manettes', 'manettes', 1),
  ('gaming-mobile', 'Refroidisseurs', 'refroidisseurs', 2)
)
insert into public.categories (parent_id, name, slug, position)
select c.id, s.name, s.slug, s.position
from sub s join public.categories c on c.slug = s.parent_slug
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- Marques
-- ---------------------------------------------------------------------
insert into public.brands (name, slug, position) values
  ('Apple', 'apple', 1), ('Samsung', 'samsung', 2), ('Xiaomi', 'xiaomi', 3), ('Oppo', 'oppo', 4),
  ('Honor', 'honor', 5), ('Realme', 'realme', 6), ('Vivo', 'vivo', 7), ('Infinix', 'infinix', 8),
  ('Tecno', 'tecno', 9), ('Nokia', 'nokia', 10), ('Anker', 'anker', 11), ('JBL', 'jbl', 12)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- Pages d'information (textes à rédiger par la société)
-- ---------------------------------------------------------------------
insert into public.pages (slug, title, content) values
  ('livraison-retours', 'Livraison & retours',
   E'## Zones et délais\nLivraison dans les 24 gouvernorats. [DÉLAIS]\n\n## Frais de livraison\n[FRAIS]\n\n## Retours\n[CONDITIONS DE RETOUR]'),
  ('garantie', 'Garantie',
   E'## Durée\nTous nos produits sont neufs et garantis [DURÉE].\n\n## Ce qui est couvert\n[À COMPLÉTER]'),
  ('cgv', 'Conditions générales de vente', E'[À RÉDIGER PAR LA SOCIÉTÉ]'),
  ('confidentialite', 'Politique de confidentialité', E'[À RÉDIGER PAR LA SOCIÉTÉ]')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- FAQ (page Aide)
-- ---------------------------------------------------------------------
insert into public.faq (question, answer, position)
select * from (values
  ('Dois-je créer un compte pour commander ?',
   'Non. Vous pouvez commander avec votre nom, votre téléphone et votre adresse. Le compte est facultatif.', 1),
  ('Quels sont les délais de livraison ?', '[DÉLAI GRAND TUNIS] dans le Grand Tunis et [DÉLAI AUTRES] dans les autres gouvernorats.', 2),
  ('Combien coûte la livraison ?', '[FRAIS DE LIVRAISON]. Le retrait en magasin est gratuit.', 3),
  ('Comment payer ?', 'En espèces à la livraison. Le paiement par carte arrive bientôt.', 4),
  ('Les produits sont-ils garantis ?', 'Oui, tous nos produits sont neufs et garantis [DURÉE DE GARANTIE].', 5),
  ('Puis-je retourner un produit ?', 'Oui, sous [X] jours selon nos conditions de retour, produit dans son emballage d’origine.', 6)
) v(question, answer, position)
where not exists (select 1 from public.faq);
