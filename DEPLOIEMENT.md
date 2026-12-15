# Mise en ligne Z.TECH

Aucune clé secrète dans ce fichier : elles sont seulement dans les réglages de Render et de Vercel.

## Adresses

| Rôle | Hébergeur | Adresse |
|---|---|---|
| Site + back-office | Vercel (projet `ztech`, plan Hobby) | https://ztech-mu-ochre.vercel.app |
| Back-office | Vercel | https://ztech-mu-ochre.vercel.app/admin |
| API | Render (workspace **Z.TECH**, service `ztech-api`, plan Free, Frankfurt) | https://ztech-api-qm6o.onrender.com/api |
| Base de données, comptes, photos | Supabase (projet `ztech`) | https://sjsvvckcxrzjfmbfboni.supabase.co |

Chaque `git push` sur `main` redéploie automatiquement le site (Vercel) et l’API (Render).

## Render (API)

- Root Directory : `backend`
- Build : `npx --yes pnpm@10.28.0 install --frozen-lockfile --prod=false && npx --yes pnpm@10.28.0 run build`
- Start : `node dist/index.js`
- Variables : `NODE_ENV=production`, `NODE_VERSION=22`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (clé **secret**), `FRONTEND_URLS=https://ztech-mu-ochre.vercel.app,https://ztech-*.vercel.app,http://localhost:3000`
- L’API est dans un workspace Render à part (**Z.TECH**) : chaque workspace a ses propres 750 heures gratuites par mois, ce qui permet de la garder éveillée 24 h/24 sans toucher aux autres services.

## Vercel (site)

- Root Directory : `frontend`, framework Next.js
- Variables (type **Config**, Production + Preview) : `NEXT_PUBLIC_API_URL=https://ztech-api-qm6o.onrender.com/api`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clé **publishable**), `NEXT_PUBLIC_SITE_URL=https://ztech-mu-ochre.vercel.app`
- Les variables `NEXT_PUBLIC_*` sont lues au build : après une modification, il faut redéployer.

## Supabase › Authentication › URL Configuration

- Site URL : `https://ztech-mu-ochre.vercel.app`
- Redirect URLs : `https://ztech-mu-ochre.vercel.app/**`, `http://localhost:3000/**`

## Surveillance (UptimeRobot)

- « ztech backend » : `https://ztech-api-qm6o.onrender.com/api/health` toutes les 5 min (empêche l’API gratuite de s’endormir)
- « ztech frontend » : `https://ztech-mu-ochre.vercel.app` toutes les 5 min
- Alerte par e-mail si un des deux ne répond plus.

## Photos

Les images envoyées ou importées par lien sont converties en WebP et réduites (produit 1200 px, slide 1920 px, bannière 1400 px, catégorie 800 px, marque 400 px) avant d’être stockées dans Supabase Storage. Les vidéos du slider sont stockées telles quelles (25 Mo maximum).
