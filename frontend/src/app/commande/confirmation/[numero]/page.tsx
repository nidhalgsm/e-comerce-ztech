import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { formatDT } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Commande enregistrée'), robots: { index: false } };
}

type Props = {
  params: Promise<{ numero: string }>;
  searchParams: Promise<{ total?: string; compte?: string }>;
};

export default async function ConfirmationPage({ params, searchParams }: Props) {
  const { numero } = await params;
  const { total, compte } = await searchParams;
  return (
    <div className="container-site py-12">
      <section className="border-line mx-auto flex max-w-2xl flex-col items-center gap-4 rounded-[14px] border px-6 py-14 text-center sm:px-10">
        <span className="grid size-[72px] place-items-center rounded-full bg-[#ecfdf3]">
          <Check className="text-success size-9" strokeWidth={2.4} />
        </span>
        <h1 className="text-[30px] font-bold">
          <T>{'Merci, votre commande est enregistrée !'}</T>
        </h1>
        <p className="leading-relaxed text-[#555]">
          <T>{'Commande n°'}</T> <strong className="text-ink">{decodeURIComponent(numero)}</strong>
          {total && (
            <>
              {' '}
              <T>{'· Total à payer à la livraison :'}</T>{' '}
              <strong className="text-ink">{formatDT(total)}</strong>
            </>
          )}
          <br />
          <T>
            {
              'Un conseiller Z.TECH vous appelle pour la confirmer. Gardez ce numéro pour suivre votre commande.'
            }
          </T>
        </p>
        {compte === 'confirmer' && (
          <Alert kind="info">
            <T>{'Votre compte est créé : ouvrez l’e-mail reçu pour l’activer.'}</T>
          </Alert>
        )}
        {compte === 'ok' && (
          <Alert kind="success">
            <T>{'Votre compte est créé, vous êtes connecté.'}</T>
          </Alert>
        )}
        {compte === 'erreur' && (
          <Alert>
            <T>
              {'Le compte n’a pas pu être créé (e-mail déjà utilisé ?). Votre commande est bien enregistrée.'}
            </T>
          </Alert>
        )}
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href={`/aide?commande=${encodeURIComponent(numero)}#suivi`} className={buttonVariants()}>
            <T>{'Suivre ma commande'}</T>
          </Link>
          <Link href="/" className={buttonVariants({ variant: 'outline' })}>
            <T>{'Retour à l’accueil'}</T>
          </Link>
        </div>
      </section>
    </div>
  );
}
