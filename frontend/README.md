# Frontend Z.TECH — site (Next.js 16 + Tailwind CSS 4)

Hébergé sur **Vercel**. Les données viennent de l'API (backend sur Render).

## Lancer en local
Le backend doit tourner (`pnpm dev` dans `backend`, port 4000).
```powershell
cd frontend
pnpm install
pnpm dev        # http://localhost:3000
```
Variables : `frontend/.env.local` (voir `.env.example` et `CONFIGURATION.md`).

## Pages (étape 3a)
| Adresse | Page |
|---|---|
| `/` | Accueil : slider, catégories, meilleures ventes, bannières, nouveautés, marques |
| `/categorie/[slug]` | Catégorie avec filtres, tri, pagination, grille / liste |
| `/recherche?q=` | Résultats de recherche (mêmes filtres) |
| `/promos` | Produits en promotion |
| `/produit/[slug]` | Fiche produit : photos, couleur / stockage, panier, WhatsApp, caractéristiques |

Communs : en-tête (recherche avec suggestions, menu « Toutes les catégories »), pied de page, bulle de contact, panier / favoris / comparateur gardés dans le navigateur.

Étape 3b : panier, commande, suivi, compte, favoris, comparateur, marques, aide, pages d'information.

## Vercel
Vercel > Add New > Project > importer le dépôt GitHub, puis **Root Directory = `frontend`** (Next.js et pnpm sont détectés).
Variables d'environnement : `NEXT_PUBLIC_API_URL` (adresse Render + `/api`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clé *publishable*), `NEXT_PUBLIC_SITE_URL` (adresse Vercel).
Elles sont lues au build : après un changement, relancer un déploiement (Deployments > Redeploy).
