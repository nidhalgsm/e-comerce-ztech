-- =====================================================================
-- Z.TECH — REMISE À ZÉRO de la base (projet neuf uniquement !)
-- Supprime toutes les tables, fonctions et types Z.TECH pour pouvoir
-- relancer l'installation proprement. NE PAS exécuter en production.
-- =====================================================================
drop trigger if exists on_auth_user_created on auth.users;

drop table if exists
  public.newsletter_subscribers, public.messages, public.settings, public.faq, public.pages,
  public.banners, public.slides, public.favorites, public.stock_movements,
  public.order_status_history, public.order_items, public.orders, public.promo_codes,
  public.product_variants, public.product_images, public.products, public.brands,
  public.categories, public.addresses, public.governorates, public.profiles
cascade;

drop sequence if exists public.order_number_seq;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'set_updated_at','my_role','is_staff','is_manager','is_service_role','handle_new_user',
      'protect_profile_role','refresh_product_aggregates','product_variants_after_change',
      'products_build_search','touch_products_search','setting','shipping_fee_for',
      'check_promo_code','create_order','set_order_status','adjust_stock','track_order',
      'search_products','category_filters')
  loop
    execute 'drop function if exists ' || f.sig || ' cascade';
  end loop;
end $$;

drop type if exists
  public.user_role, public.product_status, public.order_status, public.delivery_mode,
  public.payment_method, public.promo_type, public.media_type, public.message_source,
  public.message_status, public.stock_reason
cascade;
