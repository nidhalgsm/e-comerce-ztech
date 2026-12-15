# Backend Z.TECH — API (Express 5 + TypeScript + Supabase)

Hébergé sur **Render**. Le frontend (Vercel) appelle cette API ; l'API parle à Supabase avec la clé `service_role` (jamais exposée au navigateur).

## Lancer en local
```powershell
cd backend
copy .env.example .env      # puis remplir SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY
pnpm install
pnpm dev                    # http://localhost:4000/api/health
```

## Scripts
| Commande | Rôle |
|---|---|
| `pnpm dev` | Serveur de développement (rechargement automatique) |
| `pnpm build` | Compile TypeScript → `dist/` |
| `pnpm start` | Lance la version compilée (production) |
| `pnpm typecheck` / `pnpm lint` / `pnpm format` | Vérifications et formatage |

## Routes
| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | Santé du serveur (Render) |
| GET | `/api/home` | Accueil : slider, bannières, catégories, meilleures ventes, nouveautés, marques |
| GET | `/api/categories` · `/api/categories/:slug` | Menu des catégories, infos d'une catégorie |
| GET | `/api/brands` | Marques |
| GET | `/api/products?q=&category=&brands=&min=&max=&storage=&ram=&colors=&availability=&network=&promo=&sort=&page=&perPage=` | Catalogue, recherche, filtres, tri, pagination |
| GET | `/api/filters?category=` | Valeurs disponibles pour les filtres |
| GET | `/api/suggest?q=` | Suggestions de recherche |
| GET | `/api/products/:slug` | Fiche produit (photos, variantes, similaires) |
| POST | `/api/cart/check` | Prix et stock à jour du panier |
| POST | `/api/shipping/quote` | Frais de livraison |
| POST | `/api/promo/check` | Vérifier un code promo |
| POST | `/api/orders` | Passer une commande (avec ou sans compte) |
| POST | `/api/orders/track` | Suivi : numéro + téléphone |
| GET | `/api/settings` · `/api/governorates` · `/api/pages/:slug` · `/api/faq` | Contenus |
| POST | `/api/messages` · `/api/newsletter` | Bulle de contact / formulaire, newsletter |
| GET/PATCH | `/api/me` | Profil (jeton Supabase requis) |
| GET/POST/PATCH/DELETE | `/api/me/addresses[/:id]` | Adresses |
| GET | `/api/me/orders[/:number]` | Mes commandes |
| GET/POST/DELETE | `/api/me/favorites[/:productId]` | Favoris |

## Back-office — `/api/admin/...` (jeton d'un compte employé ou gérant)

| Accès | Routes |
|---|---|
| Employé + gérant | `GET /admin/dashboard` · `GET /admin/orders?status=&q=&from=&to=&page=` · `GET /admin/orders/:id` · `PATCH /admin/orders/:id/status` · `PATCH /admin/orders/:id` (note interne) · `GET /admin/orders/:id/whatsapp` · `GET /admin/orders/:id/print` · `GET/PATCH /admin/messages` · `GET /admin/customers` |
| Gérant | Produits : `GET/POST /admin/products` · `GET/PATCH/DELETE /admin/products/:id` |
| Gérant | Variantes et stock : `POST /admin/products/:id/variants` · `PATCH/DELETE /admin/variants/:id` · `POST /admin/variants/:id/stock` · `GET /admin/stock/movements` |
| Gérant | Photos et fichiers : `POST /admin/products/:id/images` · `PUT /admin/products/:id/images/order` · `DELETE /admin/images/:id` · `POST /admin/uploads/sign` · `DELETE /admin/uploads` |
| Gérant | `GET/POST/PATCH/DELETE` : `/admin/categories` · `/admin/brands` · `/admin/slides` (6 actives max, `PUT /admin/slides-order`) · `/admin/banners` · `/admin/faq` · `/admin/promo-codes` |
| Gérant | `GET /admin/pages` · `PUT /admin/pages/:slug` · `GET /admin/settings` · `PUT /admin/settings/:key` · `GET/PATCH /admin/governorates` · `GET/POST/PATCH /admin/team` |

Envoi d'images / vidéos : `POST /admin/uploads/sign` renvoie une URL signée ; le navigateur envoie le fichier directement à Supabase Storage (les vidéos ne passent pas par Render), puis enregistre `publicUrl` (photo produit, slide, bannière…).

Test rapide : `powershell -ExecutionPolicy Bypass -File .\tester-admin.ps1` (depuis le dossier `ztech`).

## Mise en ligne sur Render
1. Render → **New → Web Service** → choisir le dépôt GitHub `ztech`.
2. **Root Directory** : `backend` · **Runtime** : Node · **Region** : Frankfurt.
3. **Build Command** : `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build`
4. **Start Command** : `pnpm start`
5. **Health Check Path** : `/api/health`
6. **Environment** : `NODE_ENV=production`, `NODE_VERSION=22`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_URLS` (adresses Vercel, ex. `https://ztech.vercel.app,https://ztech-*.vercel.app`), `RESEND_API_KEY`, `MAIL_FROM`, `SHOP_NOTIFY_EMAIL`.

(Ou : Render → New → **Blueprint** avec le fichier `render.yaml`.)
