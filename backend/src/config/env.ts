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
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Variables d’environnement invalides :', z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = {
  ...parsed.data,
  frontendUrls: parsed.data.FRONTEND_URLS.split(',')
    .map((u) => u.trim().replace(/\/$/, ''))
    .filter(Boolean),
  isProd: parsed.data.NODE_ENV === 'production',
};
