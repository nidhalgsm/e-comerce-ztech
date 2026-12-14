import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginView } from '@/components/auth/login-view';

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="container-site max-w-[1100px] py-12">
      <Suspense>
        <LoginView />
      </Suspense>
    </div>
  );
}
