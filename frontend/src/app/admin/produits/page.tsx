'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FileSpreadsheet, Plus, Search } from 'lucide-react';
import { cn, formatDT } from '@/lib/utils';
import { useAdminData, type Paged } from '@/components/admin/use-admin';
import { PRODUCT_STATUS, categoryOptions, useCatalogLists } from '@/components/admin/catalog-data';
import { Badge, Empty, PageHeader, Pager, Skeleton, Table, inputClass, td, th } from '@/components/admin/ui';
import { PhonePlaceholder } from '@/components/ui/phone-placeholder';
import { buttonVariants } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface Row {
  id: string;
  name: string;
  slug: string;
  status: 'active' | 'arriving' | 'hidden';
  is_new: boolean;
  is_featured: boolean;
  price_from: number | null;
  total_stock: number;
  sales_count: number;
  brand: { name: string } | null;
  category: { name: string } | null;
  image: string | null;
}

function Products() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { categories, brands } = useCatalogLists();
  const q = sp.get('q') ?? '';
  const setParams = (next: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    if (!('page' in next)) p.delete('page');
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };
  const qs = new URLSearchParams({ page: sp.get('page') ?? '1', perPage: '25' });
  for (const [k, api] of [
    ['q', 'q'],
    ['statut', 'status'],
    ['categorie', 'category_id'],
    ['marque', 'brand_id'],
  ] as const) {
    const v = sp.get(k);
    if (v) qs.set(api, v);
  }
  const { data, error, loading } = useAdminData<Paged<Row>>(`/products?${qs.toString()}`);

  return (
    <>
      <PageHeader
        title="Produits"
        subtitle="Chaque produit a une ou plusieurs variantes (couleur, stockage…) avec leur prix et leur stock."
      >
        <Link href="/admin/produits/import" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
          <FileSpreadsheet className="size-4" /> Importer depuis Excel
        </Link>
        <Link href="/admin/produits/nouveau" className={buttonVariants({ size: 'sm' })}>
          <Plus className="size-4" /> Nouveau produit
        </Link>
      </PageHeader>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr]">
        <form
          className="relative sm:col-span-2 xl:col-span-1"
          onSubmit={(e) => {
            e.preventDefault();
            setParams({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim() });
          }}
        >
          <label htmlFor="p-q" className="sr-only">
            Rechercher un produit
          </label>
          <Search className="text-muted pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <input
            id="p-q"
            key={q}
            name="q"
            defaultValue={q}
            placeholder="Nom du produit, puis Entrée"
            className={cn(inputClass, 'pl-10')}
          />
        </form>
        <select
          aria-label="Statut"
          value={sp.get('statut') ?? ''}
          onChange={(e) => setParams({ statut: e.target.value })}
          className={inputClass}
        >
          <option value="">Tous les statuts</option>
          {Object.entries(PRODUCT_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Catégorie"
          value={sp.get('categorie') ?? ''}
          onChange={(e) => setParams({ categorie: e.target.value })}
          className={inputClass}
        >
          <option value="">Toutes les catégories</option>
          {categoryOptions(categories).map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Marque"
          value={sp.get('marque') ?? ''}
          onChange={(e) => setParams({ marque: e.target.value })}
          className={inputClass}
        >
          <option value="">Toutes les marques</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton />
      ) : data.items.length === 0 ? (
        <Empty
          action={
            <Link href="/admin/produits/nouveau" className="text-brand-dark font-semibold">
              Ajouter un produit
            </Link>
          }
        >
          Aucun produit trouvé.
        </Empty>
      ) : (
        <div className={cn(loading && 'opacity-60')}>
          <Table minWidth={860}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  Produit
                </th>
                <th scope="col" className={th}>
                  Marque
                </th>
                <th scope="col" className={th}>
                  Catégorie
                </th>
                <th scope="col" className={th}>
                  Prix
                </th>
                <th scope="col" className={th}>
                  Stock
                </th>
                <th scope="col" className={th}>
                  Ventes
                </th>
                <th scope="col" className={th}>
                  Statut
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id} className="hover:bg-[#fafafa]">
                  <td className={td}>
                    <Link href={`/admin/produits/${p.id}`} className="flex items-center gap-3">
                      <span className="bg-surface flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg">
                        {p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.image} alt="" className="size-full object-contain" />
                        ) : (
                          <PhonePlaceholder className="h-8" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="text-ink hover:text-brand-dark block font-semibold">{p.name}</span>
                        <span className="flex gap-1.5 pt-0.5">
                          {p.is_new && (
                            <span className="text-brand-dark text-[12px] font-semibold">Nouveau</span>
                          )}
                          {p.is_featured && (
                            <span className="text-[12px] font-semibold text-[#3730a3]">Mis en avant</span>
                          )}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className={td}>{p.brand?.name ?? '—'}</td>
                  <td className={td}>{p.category?.name ?? '—'}</td>
                  <td className={`${td} font-semibold whitespace-nowrap`}>{formatDT(p.price_from)}</td>
                  <td
                    className={cn(
                      td,
                      'font-semibold',
                      p.total_stock === 0 ? 'text-red-700' : p.total_stock <= 2 && 'text-brand-dark',
                    )}
                  >
                    {p.total_stock}
                  </td>
                  <td className={td}>{p.sales_count}</td>
                  <td className={td}>
                    <Badge className={PRODUCT_STATUS[p.status].cls}>{PRODUCT_STATUS[p.status].label}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager
            page={data.page}
            perPage={data.perPage}
            total={data.total}
            onPage={(p) => setParams({ page: String(p) })}
          />
        </div>
      )}
    </>
  );
}

export default function ProductsPage() {
  return (
    <Suspense>
      <Products />
    </Suspense>
  );
}
