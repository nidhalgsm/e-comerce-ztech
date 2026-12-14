import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountView } from '@/components/account/account-view';

export const metadata: Metadata = { title: 'Mon compte', robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="container-site pt-7 pb-18">
      <Suspense>
        <AccountView />
      </Suspense>
    </div>
  );
}
