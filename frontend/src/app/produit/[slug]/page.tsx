import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Store, Truck, Wallet, RotateCcw } from 'lucide-react';
import { ApiError, getProduct, getSettings } from '@/lib/api';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { ProductGallery } from '@/components/product/product-gallery';
import { BuyBox } from '@/components/product/buy-box';
import { ProductGrid, StockBadge } from '@/components/product/product-card';
import { SectionTitle } from '@/components/ui/section-title';
import { RatingSummary, ReviewList } from '@/components/product/reviews';
import { TrackViewItem } from '@/components/layout/analytics';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  try {
    return await getProduct(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  const description =
    p.seo_description ??
    p.short_description ??
    `${p.name} neuf et garanti chez Z.TECH. Livraison partout en Tunisie.`;
  return {
    title: p.seo_title ?? p.name,
    description,
    alternates: { canonical: `/produit/${p.slug}` },
    openGraph: { title: p.name, description, images: p.images[0] ? [p.images[0].url] : undefined },
  };
}

export default async function ProductPage({ params }: Props) {
  const t = await getT();
  const { slug } = await params;
  const [p, settings] = await Promise.all([load(slug), getSettings().catch(() => null)]);
  const inStock = p.variants.some((v) => v.available);
  const shipping = settings?.shipping;
  const specs = Object.entries(p.specs ?? {}).filter(([, v]) => v && !String(v).startsWith('['));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    image: p.images.map((i) => i.url),
    brand: p.brand ? { '@type': 'Brand', name: p.brand.name } : undefined,
    description: p.short_description ?? undefined,
    aggregateRating: p.rating
      ? { '@type': 'AggregateRating', ratingValue: p.rating.average, reviewCount: p.rating.count }
      : undefined,
    offers: p.variants.map((v) => ({
      '@type': 'Offer',
      sku: v.sku ?? v.id,
      price: v.price,
      priceCurrency: 'TND',
      availability: v.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    })),
  };

  return (
    <div className="container-site flex flex-col gap-10 pt-5 pb-18">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <TrackViewItem id={p.id} name={p.name} price={p.price_from === null ? null : Number(p.price_from)} />
      <Breadcrumb
        items={[
          ...(p.category ? [{ label: p.category.name, href: `/categorie/${p.category.slug}` }] : []),
          { label: p.name },
        ]}
      />
      <section className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
        <ProductGallery images={p.images} name={p.name} />
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap gap-2">
              <StockBadge status={p.status} inStock={inStock} />
              {p.has_5g && (
                <span className="bg-ink flex h-[26px] items-center rounded-full px-2.5 text-xs font-bold text-white">
                  5G
                </span>
              )}
            </div>
            {p.brand && (
              <span className="text-brand-dark text-xs font-bold tracking-wider uppercase">
                {p.brand.name}
              </span>
            )}
            <h1 className="text-[34px] leading-tight font-bold tracking-tight lg:text-[40px]">{p.name}</h1>
            <RatingSummary rating={p.rating} />
            {p.short_description && <p className="text-[#555]">{p.short_description}</p>}
            {p.warranty && (
              <p className="text-muted text-sm">
                <T>{'Garantie'}</T> {p.warranty}
              </p>
            )}
            {p.compatible_with?.length > 0 && (
              <p className="text-sm text-[#555]">
                <strong className="text-ink">
                  <T>{'Compatible avec :'}</T>{' '}
                </strong>
                {p.compatible_with.join(', ')}
              </p>
            )}
          </div>
          <BuyBox product={p} settings={settings} />
          <ul className="grid grid-cols-2 gap-3 text-[13px] text-[#555]">
            {[
              {
                icon: Truck,
                title: t('Livraison'),
                text:
                  shipping?.delay_grand_tunis && !shipping.delay_grand_tunis.startsWith('[')
                    ? `${shipping.delay_grand_tunis} (Grand Tunis)`
                    : t('Partout en Tunisie'),
              },
              { icon: Wallet, title: t('Paiement'), text: t('À la livraison') },
              { icon: Store, title: t('Retrait en magasin'), text: t('Gratuit') },
              { icon: RotateCcw, title: t('Retour'), text: t('Voir les conditions') },
            ].map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3 rounded-[14px] border border-[#ececec] p-3.5">
                <Icon className="text-brand-dark size-5 shrink-0" strokeWidth={1.8} />
                <span>
                  <strong className="text-ink block text-sm">{title}</strong>
                  {text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {(specs.length > 0 || p.description) && (
        <section className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          {specs.length > 0 && (
            <div className="flex flex-col gap-4">
              <h2 className="text-[26px] font-semibold">
                <T>{'Caractéristiques'}</T>
              </h2>
              <table className="w-full text-[15px]">
                <tbody>
                  {specs.map(([k, v]) => (
                    <tr key={k} className="border-b border-[#ececec]">
                      <th scope="row" className="text-muted w-2/5 py-3.5 text-start font-medium">
                        {k}
                      </th>
                      <td className="py-3.5">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {p.description && (
            <div className="flex flex-col gap-4">
              <h2 className="text-[26px] font-semibold">
                <T>{'Description'}</T>
              </h2>
              <div className="leading-relaxed whitespace-pre-line text-[#444]">{p.description}</div>
            </div>
          )}
        </section>
      )}

      {p.accessories?.length > 0 && (
        <section className="flex flex-col gap-6">
          <SectionTitle title={t('Accessoires compatibles')} />
          <ProductGrid products={p.accessories} />
        </section>
      )}

      <ReviewList productId={p.id} initial={p.reviews ?? []} rating={p.rating ?? null} />

      {p.related.length > 0 && (
        <section className="flex flex-col gap-6">
          <SectionTitle
            title={t('Vous aimerez aussi')}
            href={p.category ? `/categorie/${p.category.slug}` : undefined}
          />
          <ProductGrid products={p.related} />
        </section>
      )}
    </div>
  );
}
