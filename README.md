# Z.TECH — Boutique en ligne (smartphones & accessoires)

| Dossier | Contenu | Hébergement |
|---|---|---|
| `frontend/` | Site + back-office (Next.js, TypeScript, Tailwind, shadcn/ui) | Netlify |
| `backend/` | API (Node.js, TypeScript) | Render |
| `supabase/` | Base de données : migrations SQL, sécurité, données de départ | Supabase |

## Étape 1 — Base de données Supabase

### 1. Créer le projet
1. https://supabase.com → **New project** → nom `ztech`, région européenne (la plus proche de la Tunisie).
2. Noter le **mot de passe de la base** dans un endroit sûr.

### 2. Exécuter le SQL

**Méthode simple (recommandée) :** SQL Editor → New query → copier-coller **tout** `supabase/install_complet.sql` → **Run**.
Puis, en développement seulement, `supabase/seed_demo.sql`.

En cas d'erreur à mi-chemin : exécuter `supabase/reset.sql` (projet neuf uniquement, efface les tables Z.TECH), puis relancer `install_complet.sql`.

**Méthode fichier par fichier (dans cet ordre) :**
Supabase → **SQL Editor** → **New query** → copier-coller le fichier → **Run**.

| Ordre | Fichier | Rôle |
|---|---|---|
| 1 | `supabase/migrations/20261213000001_schema.sql` | Tables |
| 2 | `supabase/migrations/20261213000002_functions.sql` | Fonctions (commande, stock, recherche…) |
| 3 | `supabase/migrations/20261213000003_security.sql` | Sécurité (RLS), stockage des fichiers, temps réel |
| 3 bis | `supabase/migrations/20261214000004_grants.sql` | Droits d'accès des rôles (évite « permission denied ») |
| 4 | `supabase/seed.sql` | Gouvernorats, paramètres, catégories, marques, pages, FAQ |
| 5 | `supabase/seed_demo.sql` | **Développement uniquement** : 4 produits de démo (prix fictifs) |

Chaque fichier doit afficher « Success. No rows returned ».

### 3. Créer le compte gérant (admin)
1. **Authentication → Users → Add user → Create new user** : e-mail + mot de passe, cocher **Auto Confirm User**.
2. SQL Editor :
   ```sql
   update public.profiles set role = 'gerant' where email = 'VOTRE_EMAIL';
   ```

### 4. Vérifier
```sql
select count(*) from public.governorates;  -- 24
select count(*) from public.categories;    -- 35
select count(*) from public.brands;        -- 12
select name, price_from, total_stock from public.products;  -- produits de démo
select * from public.search_products('galaxi');             -- recherche avec faute de frappe
select email, role from public.profiles;                    -- votre compte = gerant
```

### 5. Récupérer les clés (pour les étapes suivantes)
**Project Settings → API** :
- `Project URL` et clé **anon / publishable** → frontend (publique).
- Clé **service_role / secret** → backend uniquement. **Ne jamais la mettre dans le frontend ni sur GitHub.**

## Règles de gestion déjà en place dans la base
- Le total d'une commande est toujours recalculé par la base (`create_order`), jamais pris du navigateur.
- Le stock est réservé dès la commande, et rendu automatiquement si elle est annulée ou retournée.
- Les produits « En arrivage » ne peuvent pas être commandés (paramètre `orders.allow_preorder`).
- Frais de livraison : frais par défaut (`shipping.default_fee`) ou frais propres à un gouvernorat ; retrait en magasin gratuit.
- Numéros de commande : `ZT-000001`, `ZT-000002`… (un numéro peut être sauté si une commande échoue).
- Suivi sans compte : numéro de commande + téléphone (`track_order`).
- Un client ne peut jamais se donner le rôle gérant ou employé.
