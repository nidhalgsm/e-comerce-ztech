import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountView } from '@/components/account/account-view';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Mon compte'), robots: { index: false } };
}

export default function AccountPage() {
  return (
    <div className="container-site pt-7 pb-18">
      <Suspense>
        <AccountView />
      </Suspense>
    </div>
  );
}
