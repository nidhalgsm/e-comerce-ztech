import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import type { Category, Settings } from '@/lib/types';
import { SocialLinks } from '@/components/ui/social-icons';
import { LangSwitch } from './lang-switch';
import { HeaderActions } from './header-actions';
import { MegaMenu } from './mega-menu';
import { SearchBox } from './search-box';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

const quickLinks = [
  { label: 'Smartphones', href: '/categorie/smartphones' },
  { label: 'Tablettes', href: '/categorie/tablettes' },
  { label: 'Montres', href: '/categorie/montres-connectees' },
  { label: 'Audio', href: '/categorie/audio' },
  { label: 'Accessoires', href: '/categorie/charge-cables' },
  { label: 'Marques', href: '/marques' },
];

export async function Header({
  categories,
  settings,
}: {
  categories: Category[];
  settings: Settings | null;
}) {
  const t = await getT();
  const phone = settings?.store.phone && !settings.store.phone.startsWith('[') ? settings.store.phone : null;
  return (
    <header className="bg-white">
      <div className="bg-ink-dark text-xs text-[#d4d4d8]">
        <div className="container-site flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-1">
          <span className="py-1">
            <T>{'Livraison dans les 24 gouvernorats · Paiement à la livraison'}</T>
          </span>
          <span className="flex items-center gap-5">
            <SocialLinks settings={settings} variant="bar" />
            <LangSwitch />
            <span className="hidden gap-5 sm:flex">
              <Link href="/aide#suivi" className="hover:text-white">
                <T>{'Suivre ma commande'}</T>
              </Link>
              <Link href="/aide" className="hover:text-white">
                <T>{'Aide'}</T>
              </Link>
            </span>
          </span>
        </div>
      </div>

      <div className="container-site flex flex-wrap items-center gap-x-4 gap-y-3 py-3 sm:gap-x-9 sm:py-4">
        <Link href="/" aria-label={t('Z.TECH, accueil')}>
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
              <span className="text-muted text-[11px]">
                <T>{'Appelez-nous'}</T>
              </span>
              <span className="font-display text-lg font-bold">{phone}</span>
            </span>
          </a>
        )}
        <div className="ms-auto lg:ms-0">
          <HeaderActions />
        </div>
      </div>

      <div className="bg-ink">
        <div className="container-site flex items-center gap-1 text-sm font-semibold">
          <MegaMenu categories={categories} />
          <nav
            aria-label={t('Liens rapides')}
            className="flex flex-1 scrollbar-none items-center overflow-x-auto"
          >
            {quickLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="hover:text-brand flex h-[52px] shrink-0 items-center px-4 text-white"
              >
                <T>{l.label}</T>
              </Link>
            ))}
            <Link
              href="/promos"
              className="text-ink hover:bg-brand-soft ms-2 flex h-[34px] shrink-0 items-center rounded-lg bg-white px-4"
            >
              <T>{'Promos'}</T>
            </Link>
            <Link
              href="/aide"
              className="hover:text-brand ms-auto hidden h-[52px] shrink-0 items-center ps-4 text-white md:flex"
            >
              <T>{'Aide & contact'}</T>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
