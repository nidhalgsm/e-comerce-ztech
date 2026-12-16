'use client';

import Link from 'next/link';
import { AlertTriangle, ClipboardList, Mail, TrendingUp } from 'lucide-react';
import { formatDT, variantLabel } from '@/lib/utils';
import { useAdmin, useAdminData } from '@/components/admin/use-admin';
import { Card, Empty, PageHeader, Skeleton, Table, td, th, shortDate } from '@/components/admin/ui';
import { OrderBadge } from '@/components/admin/order-status';
import { Alert } from '@/components/ui/field';

interface Dashboard {
  ordersToday: number;
  ordersToConfirm: number;
  monthOrders: number;
  monthRevenue: number;
  monthDelivered: number;
  lowStockThreshold: number;
  lowStock: {
    id: string;
    sku: string | null;
    color_name: string | null;
    storage_gb: number | null;
    stock: number;
    product: { name: string };
  }[];
  unreadMessages: number;
  recentOrders: {
    id: string;
    number: string;
    first_name: string;
    last_name: string;
    phone: string;
    total: number;
    status: string;
    created_at: string;
  }[];
}

function Kpi({
  label,
  value,
  sub,
  href,
  icon: Icon,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  href?: string;
  icon: typeof Mail;
  accent?: boolean;
}) {
  const body = (
    <div
      className={`flex h-full flex-col gap-2 rounded-[14px] border p-5 ${accent ? 'border-brand bg-brand-soft' : 'border-line bg-white'}`}
    >
      <span className="flex items-center gap-2 text-sm text-[#555]">
        <Icon className="size-4" /> {label}
      </span>
      <span className="font-display text-[28px] leading-none font-bold">{value}</span>
      {sub && <span className="text-muted text-[13px]">{sub}</span>}
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-[14px] transition-shadow hover:shadow-md">
      {body}
    </Link>
  ) : (
    body
  );
}

export default function DashboardPage() {
  const { name, role } = useAdmin();
  const { data, error } = useAdminData<Dashboard>('/dashboard', ['ztech:new-order', 'ztech:new-message']);

  return (
    <>
      <PageHeader title={`Bonjour ${name.split(' ')[0]}`} subtitle="Voici l’activité de la boutique." />
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              label="À confirmer"
              value={data.ordersToConfirm}
              sub="Nouvelles commandes à appeler"
              href="/admin/commandes?statut=nouvelle"
              icon={ClipboardList}
              accent={data.ordersToConfirm > 0}
            />
            <Kpi
              label="Commandes aujourd’hui"
              value={data.ordersToday}
              icon={ClipboardList}
              href="/admin/commandes"
            />
            <Kpi
              label="Chiffre du mois"
              value={formatDT(data.monthRevenue)}
              sub={`${data.monthOrders} commandes · ${formatDT(data.monthDelivered)} déjà livrés`}
              icon={TrendingUp}
            />
            <Kpi
              label="Messages non lus"
              value={data.unreadMessages}
              icon={Mail}
              href="/admin/messages"
              accent={data.unreadMessages > 0}
            />
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card
              title="Dernières commandes"
              actions={
                <Link href="/admin/commandes" className="text-brand-dark text-sm font-semibold">
                  Tout voir
                </Link>
              }
            >
              {data.recentOrders.length === 0 ? (
                <Empty>Aucune commande pour l’instant.</Empty>
              ) : (
                <Table minWidth={560}>
                  <thead>
                    <tr>
                      <th scope="col" className={th}>
                        N°
                      </th>
                      <th scope="col" className={th}>
                        Client
                      </th>
                      <th scope="col" className={th}>
                        Total
                      </th>
                      <th scope="col" className={th}>
                        Statut
                      </th>
                      <th scope="col" className={th}>
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#fafafa]">
                        <td className={td}>
                          <Link
                            href={`/admin/commandes/${o.id}`}
                            className="text-brand-dark font-semibold whitespace-nowrap"
                          >
                            {o.number}
                          </Link>
                        </td>
                        <td className={td}>
                          {o.first_name} {o.last_name}
                        </td>
                        <td className={`${td} font-semibold whitespace-nowrap`}>{formatDT(o.total)}</td>
                        <td className={td}>
                          <OrderBadge status={o.status} />
                        </td>
                        <td className={`${td} text-muted whitespace-nowrap`}>{shortDate(o.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>

            <Card
              title={
                <span className="flex items-center gap-2">
                  <AlertTriangle className="text-brand-dark size-5" /> Stock faible (≤{' '}
                  {data.lowStockThreshold})
                </span>
              }
            >
              {data.lowStock.length === 0 ? (
                <p className="text-muted text-[15px]">Aucun produit en rupture ou presque.</p>
              ) : (
                <ul className="divide-line flex flex-col divide-y">
                  {data.lowStock.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{v.product.name}</span>
                        <span className="text-muted text-[13px]">
                          {variantLabel(v) || v.sku || 'Variante unique'}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 font-bold ${v.stock === 0 ? 'text-red-700' : 'text-brand-dark'}`}
                      >
                        {v.stock === 0 ? 'Rupture' : `${v.stock} restant${v.stock > 1 ? 's' : ''}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {role === 'gerant' && data.lowStock.length > 0 && (
                <Link
                  href="/admin/produits"
                  className="text-brand-dark mt-3 inline-block text-sm font-semibold"
                >
                  Réapprovisionner
                </Link>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
