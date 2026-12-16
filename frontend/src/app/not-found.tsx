import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { T } from '@/lib/i18n/client';

export default async function NotFound() {
  return (
    <div className="container-site flex flex-col items-center gap-5 py-20 text-center">
      <p
        aria-hidden="true"
        className="font-display text-brand text-[120px] leading-none font-bold tracking-tighter"
      >
        404
      </p>
      <h1 className="text-3xl font-bold">
        <T>{'Oups, cette page n’existe pas'}</T>
      </h1>
      <p className="max-w-lg text-[#555]">
        <T>
          {
            'Le lien est peut-être ancien ou le produit n’est plus disponible. Essayez une recherche ou revenez à l’accueil.'
          }
        </T>
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants()}>
          <T>{'Retour à l’accueil'}</T>
        </Link>
        <Link href="/categorie/smartphones" className={buttonVariants({ variant: 'outline' })}>
          <T>{'Voir les smartphones'}</T>
        </Link>
      </div>
    </div>
  );
}
