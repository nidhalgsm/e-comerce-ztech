import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginView } from '@/components/auth/login-view';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Connexion'), robots: { index: false } };
}

export default function LoginPage() {
  return (
    <div className="container-site max-w-[1100px] py-12">
      <Suspense>
        <LoginView />
      </Suspense>
    </div>
  );
}
