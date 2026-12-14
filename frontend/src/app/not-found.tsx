import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container-site flex flex-col items-center gap-5 py-20 text-center">
      <p
        aria-hidden="true"
        className="font-display text-brand text-[120px] leading-none font-bold tracking-tighter"
      >
        404
      </p>
      <h1 className="text-3xl font-bold">Oups, cette page n’existe pas</h1>
      <p className="max-w-lg text-[#555]">
        Le lien est peut-être ancien ou le produit n’est plus disponible. Essayez une recherche ou revenez à
        l’accueil.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants()}>
          Retour à l’accueil
        </Link>
        <Link href="/categorie/smartphones" className={buttonVariants({ variant: 'outline' })}>
          Voir les smartphones
        </Link>
      </div>
    </div>
  );
}
