import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  FRONTEND_URLS: z.string().default('http://localhost:3000'),
  RESEND_API_KEY: z.string().optional().default(''),
  MAIL_FROM: z.string().optional().default('Z.TECH <onboarding@resend.dev>'),
  SHOP_NOTIFY_EMAIL: z.string().optional().default(''),
  SENTRY_DSN: z.string().optional().default(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Variables d’environnement invalides :', z.prettifyError(parsed.error));
  process.exit(1);
}

const frontendUrls = parsed.data.FRONTEND_URLS.split(',')
  .map((u) => u.trim().replace(/\/$/, ''))
  .filter(Boolean);

/** « https://ztech-*.vercel.app » autorise aussi les adresses de prévisualisation de Vercel. */
const patterns = frontendUrls
  .filter((u) => u.includes('*'))
  .map((u) => new RegExp(`^${u.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+')}$`, 'i'));

export const env = {
  ...parsed.data,
  frontendUrls,
  isAllowedOrigin: (origin: string) => frontendUrls.includes(origin) || patterns.some((r) => r.test(origin)),
  /** Adresse publique du site (liens dans les e-mails) : la première adresse sans « * ». */
  siteUrl: frontendUrls.find((u) => !u.includes('*')) ?? 'http://localhost:3000',
  isProd: parsed.data.NODE_ENV === 'production',
};
