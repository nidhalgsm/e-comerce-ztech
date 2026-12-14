import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ApiError, getCategory, getFilters, getProducts } from '@/lib/api';
import { Breadcrumb, CatalogView, toApiParams } from '@/components/catalog/catalog-view';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function loadCategory(slug: string) {
  try {
    return await getCategory(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await loadCategory(slug);
  return {
    title: c.name,
    description:
      c.description ??
      `${c.name} neufs et garantis chez Z.TECH : livraison partout en Tunisie, paiement à la livraison.`,
    alternates: { canonical: `/categorie/${c.slug}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const [category, data, filters] = await Promise.all([
    loadCategory(slug),
    getProducts(toApiParams(sp, { category: slug })),
    getFilters(slug),
  ]);
  const crumbs = [
    ...(category.parent ? [{ label: category.parent.name, href: `/categorie/${category.parent.slug}` }] : []),
    { label: category.name },
  ];
  return (
    <div className="container-site flex flex-col gap-6 pt-5 pb-18">
      <Breadcrumb items={crumbs} />
      <div>
        <h1 className="text-[34px] font-bold tracking-tight">{category.name}</h1>
        {category.description && <p className="mt-1.5 text-[#555]">{category.description}</p>}
      </div>
      {category.banner_url && (
        <div className="bg-surface relative h-[180px] overflow-hidden rounded-2xl sm:h-[220px]">
          {/\.(mp4|webm)$/i.test(category.banner_url) ? (
            <video
              src={category.banner_url}
              autoPlay
              muted
              loop
              playsInline
              className="size-full object-cover"
            />
          ) : (
            <Image src={category.banner_url} alt="" fill priority sizes="1232px" className="object-cover" />
          )}
        </div>
      )}
      <CatalogView data={data} filters={filters} sp={sp} />
    </div>
  );
}
