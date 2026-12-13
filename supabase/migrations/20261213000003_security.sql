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
