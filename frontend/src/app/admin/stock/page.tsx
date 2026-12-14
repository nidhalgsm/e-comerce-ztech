'use client';

import { useState } from 'react';
import { cn, variantLabel } from '@/lib/utils';
import { useAdminData, type Paged } from '@/components/admin/use-admin';
import { Empty, PageHeader, Pager, Skeleton, Table, shortDate, td, th } from '@/components/admin/ui';
import { Alert } from '@/components/ui/field';

interface Movement {
  id: string;
  quantity: number;
  reason: 'commande' | 'annulation' | 'reassort' | 'correction' | 'retour';
  note: string | null;
  created_at: string;
  order: { number: string } | null;
  by: { first_name: string | null; last_name: string | null } | null;
  variant: {
    sku: string | null;
    color_name: string | null;
    storage_gb: number | null;
    product: { name: string };
  } | null;
}

const REASON: Record<string, string> = {
  commande: 'Commande',
  annulation: 'Annulation',
  reassort: 'Réassort',
  correction: 'Correction',
  retour: 'Retour',
};

export default function StockPage() {
  const [page, setPage] = useState(1);
  const { data, error } = useAdminData<Paged<Movement>>(`/stock/movements?page=${page}&perPage=30`);
  return (
    <>
      <PageHeader
        title="Mouvements de stock"
        subtitle="Chaque entrée et sortie est enregistrée : commandes, annulations, réassorts et corrections."
      />
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton />
      ) : data.items.length === 0 ? (
        <Empty>Aucun mouvement pour l’instant.</Empty>
      ) : (
        <>
          <Table minWidth={760}>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  Date
                </th>
                <th scope="col" className={th}>
                  Produit
                </th>
                <th scope="col" className={th}>
                  Quantité
                </th>
                <th scope="col" className={th}>
                  Motif
                </th>
                <th scope="col" className={th}>
                  Détail
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((m) => (
                <tr key={m.id}>
                  <td className={`${td} text-muted whitespace-nowrap`}>{shortDate(m.created_at)}</td>
                  <td className={td}>
                    <span className="font-medium">{m.variant?.product.name ?? 'Produit supprimé'}</span>
                    {m.variant && (
                      <span className="text-muted block text-[13px]">
                        {variantLabel(m.variant) || m.variant.sku}
                      </span>
                    )}
                  </td>
                  <td className={cn(td, 'font-bold', m.quantity > 0 ? 'text-success' : 'text-red-700')}>
                    {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                  </td>
                  <td className={td}>{REASON[m.reason] ?? m.reason}</td>
                  <td className={`${td} text-[#555]`}>
                    {m.order && <span className="font-medium">{m.order.number} </span>}
                    {m.note}
                    {m.by && (
                      <span className="text-muted block text-[13px]">
                        par {[m.by.first_name, m.by.last_name].filter(Boolean).join(' ')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={data.page} perPage={data.perPage} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
