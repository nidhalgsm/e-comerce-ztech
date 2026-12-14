# Frontend Z.TECH — site (Next.js 16 + Tailwind CSS 4)

Hébergé sur **Netlify**. Les données viennent de l'API (backend sur Render).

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

## Netlify
Le fichier `netlify.toml` (à la racine du dépôt) contient la configuration : dossier `frontend`, Node 22, build `pnpm build`.
Variables d'environnement à ajouter dans Netlify : voir `CONFIGURATION.md`.
