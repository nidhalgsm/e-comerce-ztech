'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { cn, formatDT } from '@/lib/utils';
import { useAdminData, type Paged } from '@/components/admin/use-admin';
import {
  Badge,
  Empty,
  PageHeader,
  Pager,
  Skeleton,
  Table,
  inputClass,
  shortDate,
  td,
  th,
} from '@/components/admin/ui';
import { Alert } from '@/components/ui/field';

interface Customer {
  phone: string;
  name: string;
  email: string | null;
  hasAccount: boolean;
  orders: number;
  spent: number;
  lastOrder: string;
}

export default function CustomersPage() {
  const [term, setTerm] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page: String(page), perPage: '25' });
  if (q) qs.set('q', q);
  const { data, error, loading } = useAdminData<Paged<Customer>>(`/customers?${qs.toString()}`);

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle="Toutes les personnes qui ont commandé, avec ou sans compte (regroupées par téléphone)."
      />
      <form
        className="relative mb-4 max-w-md"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(term.trim());
          setPage(1);
        }}
      >
        <label htmlFor="c-q" className="sr-only">
          Rechercher un client
        </label>
        <Search className="text-muted pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
        <input
          id="c-q"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Nom ou téléphone, puis Entrée"
          className={cn(inputClass, 'pl-10')}
        />
      </form>
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton />
      ) : data.items.length === 0 ? (
        <Empty>Aucun client trouvé.</Empty>
      ) : (
        <div className={cn(loading && 'opacity-60')}>
          <Table minWidth={760}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  Client
                </th>
                <th scope="col" className={th}>
                  Téléphone
                </th>
                <th scope="col" className={th}>
                  Compte
                </th>
                <th scope="col" className={th}>
                  Commandes
                </th>
                <th scope="col" className={th}>
                  Total livré
                </th>
                <th scope="col" className={th}>
                  Dernière commande
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.phone}>
                  <td className={td}>
                    <span className="font-medium">{c.name}</span>
                    {c.email && <span className="text-muted block text-[13px] break-all">{c.email}</span>}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    <a href={`tel:${c.phone}`}>{c.phone}</a>
                  </td>
                  <td className={td}>
                    {c.hasAccount ? (
                      <Badge className="text-success bg-[#ecfdf3]">Oui</Badge>
                    ) : (
                      <span className="text-muted">Non</span>
                    )}
                  </td>
                  <td className={td}>
                    <Link
                      href={`/admin/commandes?q=${encodeURIComponent(c.phone.slice(-8))}`}
                      className="text-brand-dark font-semibold"
                    >
                      {c.orders} commande{c.orders > 1 ? 's' : ''}
                    </Link>
                  </td>
                  <td className={`${td} font-semibold whitespace-nowrap`}>{formatDT(c.spent)}</td>
                  <td className={`${td} text-muted whitespace-nowrap`}>{shortDate(c.lastOrder)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={data.page} perPage={data.perPage} total={data.total} onPage={setPage} />
        </div>
      )}
    </>
  );
}
