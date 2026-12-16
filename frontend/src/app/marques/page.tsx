import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getBrands } from '@/lib/api';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t('Nos marques'),
    description: t('Toutes les marques de smartphones et d’accessoires chez Z.TECH.'),
  };
}
export const dynamic = 'force-dynamic';

export default async function BrandsPage() {
  const t = await getT();
  const brands = await getBrands().catch(() => []);
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={[{ label: t('Marques') }]} />
      <div>
        <h1 className="text-[36px] font-bold tracking-tight">
          <T>{'Nos marques'}</T>
        </h1>
        <p className="mt-1.5 text-[#555]">
          <T>{'Choisissez une marque pour voir tous ses produits.'}</T>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {brands.map((b) => (
          <Link
            key={b.id}
            href={`/recherche?brands=${b.slug}`}
            className="hover:border-ink flex flex-col gap-3.5 rounded-[14px] border border-[#ececec] p-4"
          >
            <span className="bg-surface font-display relative grid h-[90px] place-items-center rounded-xl text-[22px] font-semibold text-[#3f3f46]">
              {b.logo_url ? (
                <Image src={b.logo_url} alt="" fill sizes="200px" className="object-contain p-4" />
              ) : (
                b.name
              )}
            </span>
            <span className="text-center text-sm font-semibold">{b.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
