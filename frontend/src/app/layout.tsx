import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/outfit';
import '@fontsource-variable/noto-sans-arabic';
import './globals.css';
import { getCategories, getSettings } from '@/lib/api';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ContactBubble } from '@/components/layout/contact-bubble';
import { AuthProvider } from '@/components/auth/auth-provider';
import { SiteChrome } from '@/components/layout/site-chrome';
import { Suspense } from 'react';
import { Analytics } from '@/components/layout/analytics';
import { FreshData } from '@/components/layout/fresh-data';
import { LangProvider, T } from '@/lib/i18n/client';
import { getLang } from '@/lib/i18n/server';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Z.TECH — Smartphones et accessoires en Tunisie', template: '%s | Z.TECH' },
  description:
    'Smartphones et accessoires neufs et garantis. Livraison dans les 24 gouvernorats, paiement à la livraison.',
  openGraph: { type: 'website', locale: 'fr_TN', siteName: 'Z.TECH' },
};

export const viewport: Viewport = { themeColor: '#2f2f2f' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Si l’API ne répond pas, le site s’affiche quand même (menu et coordonnées vides)
  const [categories, settings, lang] = await Promise.all([
    getCategories().catch(() => []),
    getSettings().catch(() => null),
    getLang(),
  ]);
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <body className="flex min-h-dvh flex-col bg-white font-sans antialiased">
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-3"
        >
          <T>Aller au contenu</T>
        </a>
        <LangProvider lang={lang}>
          <AuthProvider>
            <SiteChrome
              header={<Header categories={categories} settings={settings} />}
              footer={<Footer settings={settings} />}
              extra={<ContactBubble settings={settings} />}
            >
              {children}
            </SiteChrome>
          </AuthProvider>
        </LangProvider>
        <Suspense>
          <Analytics />
          <FreshData />
        </Suspense>
      </body>
    </html>
  );
}
