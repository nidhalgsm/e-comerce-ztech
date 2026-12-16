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

## Base de données : migration 6 (16/12/2026)

`supabase/migrations/20261216000006_ameliorations.sql` à exécuter une fois dans Supabase › SQL Editor
**avant** de déployer l'API : alertes de stock, avis clients, accessoires compatibles, factures.

## Variables ajoutées

| Où | Variable | Rôle |
| --- | --- | --- |
| Render | `RESEND_API_KEY` | Envoi des e-mails (commandes, alertes de stock) |
| Render | `SHOP_NOTIFY_EMAIL` | E-mail de la boutique qui reçoit les alertes |
| Render | `SENTRY_DSN` | Erreurs de l'API dans Sentry (facultatif) |
| Vercel | `NEXT_PUBLIC_GA_ID` | Google Analytics 4, ex. `G-XXXXXXX` (facultatif) |
| Vercel | `NEXT_PUBLIC_SENTRY_DSN` | Erreurs du site dans Sentry (facultatif) |

Sans domaine vérifié chez Resend, les e-mails ne partent que vers l'adresse du compte Resend
(alertes de la boutique). Les e-mails aux clients fonctionneront après l'ajout du domaine (ztech.tn).

## GitHub Actions

- **Vérification du code** : TypeScript, ESLint et build à chaque `git push`.
- **Tests du parcours d'achat** : Playwright sur le site en ligne, chaque matin et après chaque push
  (aucune vraie commande n'est passée).
- **Sauvegarde de la base** : chaque dimanche, export SQL chiffré gardé 90 jours.
  Secrets à créer dans GitHub › Settings › Secrets and variables › Actions :
  `SUPABASE_DB_URL` (Supabase › Connect › Session pooler) et `BACKUP_PASSPHRASE` (phrase à garder).

## Langue

Le site existe en français et en arabe (bouton « العربية » en haut). Le choix est gardé dans un cookie.
Les textes de l'interface sont dans `frontend/src/lib/i18n/ar.ts` ; les fiches produits restent en français.
Le back-office reste en français.
