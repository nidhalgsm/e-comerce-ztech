-- =====================================================================
-- Z.TECH — Produits de DÉMONSTRATION (pour tester le site en développement)
-- Les prix et les stocks sont FICTIFS. À supprimer avant la mise en ligne :
--   delete from public.products where slug like 'demo-%';
-- =====================================================================

with p as (
  insert into public.products (name, slug, brand_id, category_id, short_description, specs, has_5g, is_new, is_featured)
  values
    ('Galaxy A56 5G (démo)', 'demo-galaxy-a56-5g',
      (select id from public.brands where slug = 'samsung'), (select id from public.categories where slug = 'smartphones'),
      'Produit de démonstration', '{"Écran": "[À COMPLÉTER]", "Batterie": "[À COMPLÉTER]"}', true, true, true),
    ('iPhone 16 (démo)', 'demo-iphone-16',
      (select id from public.brands where slug = 'apple'), (select id from public.categories where slug = 'smartphones'),
      'Produit de démonstration', '{"Écran": "[À COMPLÉTER]"}', true, true, true),
    ('Redmi Note 14 (démo)', 'demo-redmi-note-14',
      (select id from public.brands where slug = 'xiaomi'), (select id from public.categories where slug = 'smartphones'),
      'Produit de démonstration', '{}', false, false, true),
    ('Chargeur rapide 25W USB-C (démo)', 'demo-chargeur-25w',
      (select id from public.brands where slug = 'anker'), (select id from public.categories where slug = 'chargeurs-secteur'),
      'Produit de démonstration', '{}', false, false, false)
  on conflict (slug) do nothing
  returning id, slug
)
insert into public.product_variants (product_id, sku, color_name, color_hex, storage_gb, ram_gb, price, compare_at_price, stock, is_default, position)
select p.id, v.sku, v.color, v.hex, v.storage, v.ram, v.price, v.compare_at, v.stock, v.is_default, v.position
from p join (values
  ('demo-galaxy-a56-5g', 'DEMO-A56-NOIR-128', 'Noir', '#1F1F1F', 128, 8, 1000.000, null::numeric, 5, true, 1),
  ('demo-galaxy-a56-5g', 'DEMO-A56-NOIR-256', 'Noir', '#1F1F1F', 256, 8, 1100.000, 1200.000, 3, false, 2),
  ('demo-galaxy-a56-5g', 'DEMO-A56-ROSE-256', 'Rose', '#F2C4CE', 256, 8, 1100.000, null, 0, false, 3),
  ('demo-iphone-16', 'DEMO-IP16-NOIR-128', 'Noir', '#1F1F1F', 128, null, 3000.000, null, 2, true, 1),
  ('demo-redmi-note-14', 'DEMO-RN14-BLEU-256', 'Bleu', '#3B5BA9', 256, 8, 800.000, 900.000, 10, true, 1),
  ('demo-chargeur-25w', 'DEMO-CH25-BLANC', 'Blanc', '#F4F4F5', null, null, 50.000, null, 30, true, 1)
) as v(slug, sku, color, hex, storage, ram, price, compare_at, stock, is_default, position)
  on v.slug = p.slug;
