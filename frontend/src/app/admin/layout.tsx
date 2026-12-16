import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/admin-shell';
import { LangProvider } from '@/lib/i18n/client';

export const metadata: Metadata = {
  title: { default: 'Back-office', template: '%s · Back-office Z.TECH' },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  // Le back-office reste en français, de gauche à droite, quelle que soit la langue du site
  return (
    <LangProvider lang="fr">
      <div dir="ltr" lang="fr" className="font-[Inter_Variable,ui-sans-serif,system-ui,sans-serif]">
        <AdminShell>{children}</AdminShell>
      </div>
    </LangProvider>
  );
}
