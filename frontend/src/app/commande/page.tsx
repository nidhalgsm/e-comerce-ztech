import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/shop/checkout-form';

export const metadata: Metadata = { title: 'Finaliser la commande', robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="container-site flex flex-col gap-6 pt-7 pb-18">
      <ol aria-label="Étapes" className="flex flex-wrap items-center gap-2 text-sm font-medium">
        <li className="text-success flex items-center gap-2">
          <span className="grid size-[26px] place-items-center rounded-full bg-[#ecfdf3]">✓</span>Panier
        </li>
        <li aria-hidden="true" className="bg-line h-0.5 w-10" />
        <li aria-current="step" className="flex items-center gap-2">
          <span className="bg-brand-dark grid size-[26px] place-items-center rounded-full text-white">2</span>
          Informations &amp; livraison
        </li>
        <li aria-hidden="true" className="bg-line h-0.5 w-10" />
        <li className="text-muted flex items-center gap-2">
          <span className="grid size-[26px] place-items-center rounded-full bg-[#f4f4f5]">3</span>Confirmation
        </li>
      </ol>
      <h1 className="text-[34px] font-bold tracking-tight">Finaliser la commande</h1>
      <CheckoutForm />
    </div>
  );
}
