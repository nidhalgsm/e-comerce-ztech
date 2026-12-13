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
