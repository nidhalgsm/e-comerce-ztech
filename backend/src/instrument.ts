import * as Sentry from '@sentry/node';

/** Suivi des erreurs (Sentry). Actif seulement si SENTRY_DSN est défini sur Render. */
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV ?? 'development',
    tracesSampleRate: 0,
  });
}

export { Sentry };
