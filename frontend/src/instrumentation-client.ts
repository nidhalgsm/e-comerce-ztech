import * as Sentry from '@sentry/nextjs';

// Suivi des erreurs du navigateur (actif seulement si NEXT_PUBLIC_SENTRY_DSN est défini sur Vercel)
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: 0,
    // Erreurs sans intérêt (extensions du navigateur, coupures réseau)
    ignoreErrors: ['ResizeObserver loop', 'Failed to fetch', 'Load failed', 'NetworkError'],
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
