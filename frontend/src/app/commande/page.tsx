import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/shop/checkout-form';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Finaliser la commande'), robots: { index: false } };
}

export default async function CheckoutPage() {
  const t = await getT();
  return (
    <div className="container-site flex flex-col gap-6 pt-7 pb-18">
      <ol aria-label={t('Étapes')} className="flex flex-wrap items-center gap-2 text-sm font-medium">
        <li className="text-success flex items-center gap-2">
          <span className="grid size-[26px] place-items-center rounded-full bg-[#ecfdf3]">✓</span>
          <T>{'Panier'}</T>
        </li>
        <li aria-hidden="true" className="bg-line h-0.5 w-10" />
        <li aria-current="step" className="flex items-center gap-2">
          <span className="bg-brand-dark grid size-[26px] place-items-center rounded-full text-white">2</span>
          <T>{'Informations & livraison'}</T>
        </li>
        <li aria-hidden="true" className="bg-line h-0.5 w-10" />
        <li className="text-muted flex items-center gap-2">
          <span className="grid size-[26px] place-items-center rounded-full bg-[#f4f4f5]">3</span>
          <T>{'Confirmation'}</T>
        </li>
      </ol>
      <h1 className="text-[34px] font-bold tracking-tight">
        <T>{'Finaliser la commande'}</T>
      </h1>
      <CheckoutForm />
    </div>
  );
}
