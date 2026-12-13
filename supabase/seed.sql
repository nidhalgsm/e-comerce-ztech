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
