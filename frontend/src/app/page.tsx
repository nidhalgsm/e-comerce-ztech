import Image from 'next/image';
import Link from 'next/link';
import { getHome, getSettings } from '@/lib/api';
import type { HomeData } from '@/lib/types';

const EMPTY: HomeData = {
  slides: [],
  banners: [],
  categories: [],
  bestSellers: [],
  newArrivals: [],
  brands: [],
};
import { HeroSlider } from '@/components/home/hero-slider';
import { ProductGrid } from '@/components/product/product-card';
import { SectionTitle } from '@/components/ui/section-title';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';
import { CategoryIcon } from '@/components/layout/category-icon';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const t = await getT();
  // Si l’API ne répond pas (pendant le build par exemple), la page s’affiche vide puis se met à jour
  const [home, settings] = await Promise.all([getHome().catch(() => EMPTY), getSettings().catch(() => null)]);
  const banners = home.banners.filter((b) => b.slot.startsWith('home')).slice(0, 2);

  return (
    <div className="container-site flex flex-col gap-14 pt-6 pb-18">
      <h1 className="sr-only">
        <T>{'Z.TECH — smartphones et accessoires'}</T>
      </h1>
      <HeroSlider slides={home.slides} seconds={settings?.home.slider_autoplay_seconds ?? 5} />

      {home.categories.length > 0 && (
        <section className="flex flex-col gap-6">
          <SectionTitle title={t('Nos catégories')} />
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-7">
            {home.categories.map((c) => (
              <Link
                key={c.id}
                href={`/categorie/${c.slug}`}
                className="group bg-ink hover:bg-ink-dark hover:ring-brand flex h-[104px] flex-col items-center justify-center gap-2.5 rounded-xl px-2 text-center text-white transition hover:ring-2 sm:h-[112px]"
              >
                {c.image_url ? (
                  <span className="relative size-10">
                    <Image src={c.image_url} alt="" fill sizes="40px" className="object-contain" />
                  </span>
                ) : (
                  <CategoryIcon
                    name={c.icon}
                    className="text-brand size-8 transition-transform group-hover:scale-110"
                  />
                )}
                <span className="text-[12px] leading-tight font-semibold sm:text-[13px]">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {home.bestSellers.length > 0 && (
        <section className="flex flex-col gap-6">
          <SectionTitle title={t('Meilleures ventes')} href="/recherche?sort=ventes" />
          <ProductGrid products={home.bestSellers} />
        </section>
      )}

      {banners.length > 0 && (
        <section aria-label={t('Offres')} className="grid gap-5 md:grid-cols-2">
          {banners.map((b) => (
            <Link
              key={b.id}
              href={b.link_url ?? '/promos'}
              className="bg-surface relative aspect-[2.3/1] overflow-hidden rounded-[14px]"
            >
              <Image
                src={b.image_url}
                alt={b.alt ?? t('Offre Z.TECH')}
                fill
                sizes="(max-width: 768px) 100vw, 606px"
                className="object-cover"
              />
            </Link>
          ))}
        </section>
      )}

      {home.newArrivals.length > 0 && (
        <section className="flex flex-col gap-6">
          <SectionTitle title={t('Nouveautés')} href="/recherche?sort=nouveautes" />
          <ProductGrid products={home.newArrivals} />
        </section>
      )}

      {home.brands.length > 0 && (
        <section className="flex flex-col gap-6">
          <SectionTitle title={t('Nos marques')} href="/marques" linkLabel={t('Toutes les marques')} />
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {home.brands.slice(0, 12).map((b) => (
              <Link
                key={b.id}
                href={`/recherche?brands=${b.slug}`}
                className="font-display hover:border-ink relative grid h-[84px] place-items-center rounded-xl border border-[#ececec] text-xl font-semibold text-[#52525b]"
              >
                {b.logo_url ? (
                  <Image src={b.logo_url} alt={b.name} fill sizes="200px" className="object-contain p-4" />
                ) : (
                  b.name
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
