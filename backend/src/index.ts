import './instrument.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { db } from './lib/supabase.js';
import { errorHandler, notFound } from './lib/http.js';
import { catalog } from './routes/catalog.js';
import { shop } from './routes/shop.js';
import { content } from './routes/content.js';
import { account } from './routes/account.js';
import { admin } from './routes/admin.js';
import { extras } from './routes/extras.js';

const app = express();

app.set('trust proxy', 1); // Render est derrière un proxy (IP réelle pour la limitation)
app.disable('x-powered-by');
app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // Pas d’origine = appel serveur à serveur (Next.js côté serveur, outils) : autorisé.
      if (!origin || env.isAllowedOrigin(origin)) return cb(null, true);
      cb(null, false);
    },
    credentials: true,
  }),
);
// Import d’image : un lien « data:image/… » copié depuis Google peut peser plusieurs Mo
app.use('/api/admin/media/import', express.json({ limit: '20mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(
  '/api',
  rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }),
);

// Page d’accueil de l’API : vérifier rapidement qu’elle tourne et voir les routes principales
app.get(['/', '/api'], (_req, res) => {
  res.json({
    service: 'API Z.TECH',
    status: 'en ligne',
    routes: [
      '/api/health',
      '/api/home',
      '/api/categories',
      '/api/brands',
      '/api/products?q=galaxi',
      '/api/products/:slug',
      '/api/filters?category=smartphones',
      '/api/settings',
      '/api/governorates',
      '/api/faq',
    ],
  });
});

/**
 * Santé du service. Une petite lecture en base à chaque appel : le ping UptimeRobot (toutes les 5 min)
 * garde ainsi l’API éveillée ET le projet Supabase actif (un projet gratuit est mis en pause après 7 jours sans activité).
 */
app.get('/api/health', async (_req, res) => {
  const { error } = await db.from('settings').select('key').limit(1);
  res.status(error ? 503 : 200).json({
    ok: !error,
    db: error ? 'indisponible' : 'ok',
    service: 'ztech-api',
    time: new Date().toISOString(),
  });
});

app.use('/api', catalog);
app.use('/api', shop);
app.use('/api', content);
app.use('/api', extras);
app.use('/api/me', account);
app.use('/api/admin', admin);

app.use(notFound);
app.use(errorHandler);

app.listen(env.PORT, () => {
  console.info(`✅ API Z.TECH sur http://localhost:${env.PORT}/api (${env.NODE_ENV})`);
});
