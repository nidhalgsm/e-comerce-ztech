# Z.TECH — Configuration complète du projet

Un seul endroit pour savoir **quoi mettre, où, et pourquoi**.

## 0. Les 3 valeurs Supabase à récupérer

Supabase → projet `ztech` → **Project Settings** (engrenage en bas à gauche) :

| Valeur | Où la trouver | Forme | Va dans |
|---|---|---|---|
| **Project URL** | Data API (ou API) | `https://xxxxxxxxxxxx.supabase.co` | backend + frontend |
| **Secret key** | API Keys → Secret key (ou Legacy → `service_role`) | `sb_secret_…` / `eyJ…` | **backend uniquement** |
| **Publishable key** | API Keys → Publishable key (ou Legacy → `anon`) | `sb_publishable_…` / `eyJ…` | frontend |

## 1. Configuration automatique (recommandée)

Dans PowerShell, depuis le dossier `ztech` :

```powershell
cd "$env:USERPROFILE\Desktop\ztech"
powershell -ExecutionPolicy Bypass -File .\configurer.ps1
```

Le script demande les 3 valeurs (la clé secrète est masquée), vérifie leur forme et écrit :
- `backend\.env`
- `frontend\.env.local`

Une copie de l'ancien fichier est gardée en `.env.bak`.

## 2. Configuration à la main (si vous préférez)

```powershell
notepad backend\.env
notepad frontend\.env.local
```
Remplacer `<URL_DU_PROJET_SUPABASE>`, `<CLE_SECRETE_SUPABASE>`, `<CLE_PUBLIQUE_SUPABASE>`. Pas d'espace, pas de guillemets, pas de `/` à la fin de l'URL.

## 3. Toutes les variables

### Backend — `backend/.env` (local) et Render (production)

| Variable | Local | Render (production) | Obligatoire |
|---|---|---|---|
| `PORT` | `4000` | **ne pas mettre** (Render le fournit) | — |
| `NODE_ENV` | `development` | `production` | oui |
| `NODE_VERSION` | — | `22` | oui (Render) |
| `SUPABASE_URL` | Project URL | Project URL | **oui** |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key | Secret key | **oui** |
| `FRONTEND_URLS` | `http://localhost:3000` | `https://<site>.netlify.app` (+ `,https://ztech.tn` plus tard) | oui |
| `RESEND_API_KEY` | vide | clé Resend | non (e-mails) |
| `MAIL_FROM` | `Z.TECH <onboarding@resend.dev>` | `Z.TECH <commandes@ztech.tn>` (domaine vérifié) | non |
| `SHOP_NOTIFY_EMAIL` | votre e-mail | e-mail de la boutique | non |

### Frontend — `frontend/.env.local` (local) et Netlify (production)

| Variable | Local | Netlify (production) | Obligatoire |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | `https://<site>.netlify.app` | oui |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api` | `https://<api>.onrender.com/api` | oui |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL | Project URL | oui |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key | Publishable key | oui |
| `NEXT_PUBLIC_GA_ID` | vide | `G-XXXXXXXXXX` | non |

> Tout ce qui commence par `NEXT_PUBLIC_` est visible dans le navigateur : **jamais la clé secrète**.

## 4. Render (backend)

Render → **New → Web Service** → dépôt GitHub `ztech` :

| Réglage | Valeur |
|---|---|
| Root Directory | `backend` |
| Runtime | Node |
| Region | Frankfurt |
| Build Command | `corepack enable && pnpm install --frozen-lockfile && pnpm build` |
| Start Command | `pnpm start` |
| Health Check Path | `/api/health` |
| Instance | payante recommandée (la gratuite se met en veille) |

Puis **Environment** → ajouter les variables du tableau backend (colonne Render).

## 5. Netlify (frontend — étape 3)

Netlify → **Add new site → Import from Git** → dépôt `ztech` :

| Réglage | Valeur |
|---|---|
| Base directory | `frontend` |
| Build command | `pnpm build` |
| Publish directory | `.next` (géré automatiquement par Netlify pour Next.js) |

Puis **Site configuration → Environment variables** → variables du tableau frontend (colonne Netlify).

## 6. Supabase — réglages d'authentification

Supabase → **Authentication → URL Configuration** :

| Réglage | Local | Production |
|---|---|---|
| Site URL | `http://localhost:3000` | `https://<site>.netlify.app` |
| Redirect URLs | `http://localhost:3000/**` | `https://<site>.netlify.app/**` |

(Nécessaire pour les liens « mot de passe oublié » et de confirmation d'e-mail.)

## 7. Ordre de mise en ligne

1. Supabase prêt (étape 1) ✔
2. Backend sur Render → noter l'adresse `https://<api>.onrender.com`
3. Frontend sur Netlify avec `NEXT_PUBLIC_API_URL` = adresse Render + `/api`
4. Revenir sur Render : `FRONTEND_URLS` = adresse Netlify → redéployer
5. Supabase : Site URL + Redirect URLs = adresse Netlify

## 8. Sécurité — à vérifier avant chaque `git push`

```powershell
git status
```
`backend/.env` et `frontend/.env.local` ne doivent **jamais** apparaître. Si une clé secrète a été publiée par erreur : Supabase → API Keys → **régénérer** la clé, puis mettre à jour `.env` et Render.
