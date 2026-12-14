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
