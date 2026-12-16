'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { cn, formatDT } from '@/lib/utils';
import { useAdminData, type Paged } from '@/components/admin/use-admin';
import {
  Empty,
  PageHeader,
  Pager,
  Skeleton,
  Table,
  td,
  th,
  shortDate,
  inputClass,
} from '@/components/admin/ui';
import { ORDER_STATUSES, OrderBadge, STATUS } from '@/components/admin/order-status';
import { Alert } from '@/components/ui/field';

interface Row {
  id: string;
  number: string;
  first_name: string;
  last_name: string;
  phone: string;
  delivery_mode: 'domicile' | 'magasin';
  total: number;
  status: string;
  created_at: string;
  governorate: { name: string } | null;
}

function Orders() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const status = sp.get('statut') ?? '';
  const q = sp.get('q') ?? '';
  const from = sp.get('du') ?? '';
  const to = sp.get('au') ?? '';
  const page = Number(sp.get('page') ?? 1);

  const setParams = (next: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    if (!('page' in next)) p.delete('page');
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  const api = new URLSearchParams({ page: String(page), perPage: '25' });
  if (status) api.set('status', status);
  if (q) api.set('q', q);
  if (from) api.set('from', from);
  if (to) api.set('to', to);
  const { data, error, loading } = useAdminData<Paged<Row>>(`/orders?${api.toString()}`, 'ztech:new-order');

  return (
    <>
      <PageHeader title="Commandes" subtitle="Appelez le client pour confirmer chaque nouvelle commande." />
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Filtrer par statut">
        {['', ...ORDER_STATUSES].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            role="tab"
            aria-selected={status === s}
            onClick={() => setParams({ statut: s })}
            className={cn(
              'h-10 shrink-0 rounded-full border px-4 text-sm font-medium whitespace-nowrap',
              status === s ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink bg-white',
            )}
          >
            {s ? STATUS[s]!.label : 'Toutes'}
          </button>
        ))}
      </div>
      <form
        className="mb-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim() });
        }}
      >
        <div className="relative min-w-[240px] flex-[2_1_280px]">
          <label htmlFor="o-q" className="sr-only">
            Rechercher
          </label>
          <Search className="text-muted pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <input
            id="o-q"
            key={q}
            name="q"
            defaultValue={q}
            placeholder="N° de commande, nom ou téléphone"
            className={cn(inputClass, 'pl-10')}
          />
        </div>
        <div className="flex flex-1 gap-3">
          <div className="flex flex-1 flex-col gap-1">
            <label htmlFor="o-du" className="text-muted text-[13px]">
              Du
            </label>
            <input
              id="o-du"
              type="date"
              value={from}
              onChange={(e) => setParams({ du: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <label htmlFor="o-au" className="text-muted text-[13px]">
              Au
            </label>
            <input
              id="o-au"
              type="date"
              value={to}
              onChange={(e) => setParams({ au: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>
        <button
          type="submit"
          className="bg-ink h-12 rounded-[10px] px-5 text-[15px] font-semibold text-white"
        >
          Rechercher
        </button>
      </form>

      {error && <Alert>{error}</Alert>}
      {!data && loading ? (
        <Skeleton />
      ) : data && data.items.length === 0 ? (
        <Empty>Aucune commande ne correspond à ces critères.</Empty>
      ) : data ? (
        <div className={cn(loading && 'opacity-60')}>
          <Table minWidth={820}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  N°
                </th>
                <th scope="col" className={th}>
                  Date
                </th>
                <th scope="col" className={th}>
                  Client
                </th>
                <th scope="col" className={th}>
                  Téléphone
                </th>
                <th scope="col" className={th}>
                  Livraison
                </th>
                <th scope="col" className={th}>
                  Total
                </th>
                <th scope="col" className={th}>
                  Statut
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr
                  key={o.id}
                  className={cn('hover:bg-[#fafafa]', o.status === 'nouvelle' && 'bg-brand-soft/40')}
                >
                  <td className={td}>
                    <Link
                      href={`/admin/commandes/${o.id}`}
                      className="text-brand-dark font-semibold whitespace-nowrap"
                    >
                      {o.number}
                    </Link>
                  </td>
                  <td className={`${td} text-muted whitespace-nowrap`}>{shortDate(o.created_at)}</td>
                  <td className={td}>
                    {o.first_name} {o.last_name}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    <a href={`tel:${o.phone}`} className="hover:underline">
                      {o.phone}
                    </a>
                  </td>
                  <td className={td}>
                    {o.delivery_mode === 'magasin' ? 'Retrait magasin' : (o.governorate?.name ?? '—')}
                  </td>
                  <td className={`${td} font-semibold whitespace-nowrap`}>{formatDT(o.total)}</td>
                  <td className={td}>
                    <OrderBadge status={o.status} />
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
      ) : null}
    </>
  );
}

export default function OrdersPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
