import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { formatDT } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

export const metadata: Metadata = { title: 'Commande enregistrée', robots: { index: false } };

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
        <h1 className="text-[30px] font-bold">Merci, votre commande est enregistrée !</h1>
        <p className="leading-relaxed text-[#555]">
          Commande n° <strong className="text-ink">{decodeURIComponent(numero)}</strong>
          {total && (
            <>
              {' '}
              · Total à payer à la livraison : <strong className="text-ink">{formatDT(total)}</strong>
            </>
          )}
          <br />
          Un conseiller Z.TECH vous appelle pour la confirmer. Gardez ce numéro pour suivre votre commande.
        </p>
        {compte === 'confirmer' && (
          <Alert kind="info">Votre compte est créé : ouvrez l’e-mail reçu pour l’activer.</Alert>
        )}
        {compte === 'ok' && <Alert kind="success">Votre compte est créé, vous êtes connecté.</Alert>}
        {compte === 'erreur' && (
          <Alert>
            Le compte n’a pas pu être créé (e-mail déjà utilisé ?). Votre commande est bien enregistrée.
          </Alert>
        )}
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href={`/aide?commande=${encodeURIComponent(numero)}#suivi`} className={buttonVariants()}>
            Suivre ma commande
          </Link>
          <Link href="/" className={buttonVariants({ variant: 'outline' })}>
            Retour à l’accueil
          </Link>
        </div>
      </section>
    </div>
  );
}
