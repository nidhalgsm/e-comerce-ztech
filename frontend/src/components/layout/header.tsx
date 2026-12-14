import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import type { Category, Settings } from '@/lib/types';
import { HeaderActions } from './header-actions';
import { MegaMenu } from './mega-menu';
import { SearchBox } from './search-box';

const quickLinks = [
  { label: 'Smartphones', href: '/categorie/smartphones' },
  { label: 'Tablettes', href: '/categorie/tablettes' },
  { label: 'Montres', href: '/categorie/montres-connectees' },
  { label: 'Audio', href: '/categorie/audio' },
  { label: 'Accessoires', href: '/categorie/charge-cables' },
  { label: 'Marques', href: '/marques' },
];

export function Header({ categories, settings }: { categories: Category[]; settings: Settings | null }) {
  const phone = settings?.store.phone && !settings.store.phone.startsWith('[') ? settings.store.phone : null;
  return (
    <header className="bg-white">
      <div className="bg-ink-dark text-xs text-[#d4d4d8]">
        <div className="container-site flex flex-wrap justify-between gap-x-6 gap-y-1 py-2">
          <span>Livraison dans les 24 gouvernorats · Paiement à la livraison</span>
          <span className="hidden gap-5 sm:flex">
            <Link href="/aide#suivi" className="hover:text-white">
              Suivre ma commande
            </Link>
            <Link href="/aide" className="hover:text-white">
              Aide
            </Link>
          </span>
        </div>
      </div>

      <div className="container-site flex flex-wrap items-center gap-x-4 gap-y-3 py-3 sm:gap-x-9 sm:py-4">
        <Link href="/" aria-label="Z.TECH, accueil">
          <Image
            src="/logo.png"
            alt="Z.TECH"
            width={168}
            height={38}
            priority
            className="h-8 w-auto sm:h-[38px]"
          />
        </Link>
        <div className="order-3 flex w-full lg:order-none lg:w-auto lg:flex-1">
          <Suspense>
            <SearchBox />
          </Suspense>
        </div>
        {phone && (
          <a href={`tel:${phone.replace(/\s/g, '')}`} className="hidden items-center gap-2.5 xl:flex">
            <Phone className="text-brand-dark size-5" />
            <span className="flex flex-col leading-tight">
              <span className="text-muted text-[11px]">Appelez-nous</span>
              <span className="font-display text-lg font-bold">{phone}</span>
            </span>
          </a>
        )}
        <div className="ml-auto lg:ml-0">
          <HeaderActions />
        </div>
      </div>

      <div className="bg-ink">
        <div className="container-site flex items-center gap-1 text-sm font-semibold">
          <MegaMenu categories={categories} />
          <nav aria-label="Liens rapides" className="flex flex-1 scrollbar-none items-center overflow-x-auto">
            {quickLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="hover:text-brand flex h-[52px] shrink-0 items-center px-4 text-white"
              >
                {l.label}
              </Link>
            ))}
            <Link
              href="/promos"
              className="text-ink hover:bg-brand-soft ml-2 flex h-[34px] shrink-0 items-center rounded-lg bg-white px-4"
            >
              Promos
            </Link>
            <Link
              href="/aide"
              className="hover:text-brand ml-auto hidden h-[52px] shrink-0 items-center pl-4 text-white md:flex"
            >
              Aide &amp; contact
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
