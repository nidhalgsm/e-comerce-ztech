import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/outfit';
import './globals.css';
import { getCategories, getSettings } from '@/lib/api';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ContactBubble } from '@/components/layout/contact-bubble';
import { AuthProvider } from '@/components/auth/auth-provider';
import { SiteChrome } from '@/components/layout/site-chrome';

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
  const [categories, settings] = await Promise.all([
    getCategories().catch(() => []),
    getSettings().catch(() => null),
  ]);
  return (
    <html lang="fr">
      <body className="flex min-h-dvh flex-col bg-white font-sans antialiased">
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-white focus:p-3"
        >
          Aller au contenu
        </a>
        <AuthProvider>
          <SiteChrome
            header={<Header categories={categories} settings={settings} />}
            footer={<Footer settings={settings} />}
            extra={<ContactBubble settings={settings} />}
          >
            {children}
          </SiteChrome>
        </AuthProvider>
      </body>
    </html>
  );
}
