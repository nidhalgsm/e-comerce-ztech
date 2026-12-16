'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { cn, formatDT } from '@/lib/utils';
import { useAuth } from '@/components/auth/auth-provider';
import { STATUS } from '@/components/account/status';
import { FileDown } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { downloadFile } from '@/lib/download';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';
import { T, useT } from '@/lib/i18n/client';
import { ReviewForms, type ReviewableItem } from '@/components/product/reviews';

interface OrderDetail {
  number: string;
  created_at: string;
  status: string;
  delivery_mode: 'domicile' | 'magasin';
  city: string | null;
  address: string | null;
  postal_code: string | null;
  governorate: { name: string } | null;
  subtotal: number;
  shipping_fee: number;
  discount: number;
  total: number;
  items: {
    product_name: string;
    variant_label: string | null;
    unit_price: number;
    quantity: number;
    line_total: number;
  }[];
  history: { status: string; created_at: string }[];
}

export default function OrderDetailPage({ params }: { params: Promise<{ numero: string }> }) {
  const t = useT();
  const { numero } = use(params);
  const router = useRouter();
  const { token, loading, session } = useAuth();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [reviewable, setReviewable] = useState<ReviewableItem[]>([]);
  const [invoiceError, setInvoiceError] = useState('');

  useEffect(() => {
    if (!loading && !session) router.replace(`/connexion?retour=/compte/commandes/${numero}`);
  }, [loading, session, router, numero]);
  useEffect(() => {
    if (token)
      api<OrderDetail>(`/me/orders/${numero}`, { token })
        .then(setOrder)
        .catch(() => setMissing(true));
  }, [token, numero]);
  useEffect(() => {
    if (token && order?.status === 'livree')
      api<{ items: ReviewableItem[] }>(`/me/orders/${numero}/reviews`, { token })
        .then((r) => setReviewable(r.items))
        .catch(() => setReviewable([]));
  }, [token, numero, order?.status]);

  const invoice = async () => {
    setInvoiceError('');
    try {
      await downloadFile(`/me/orders/${numero}/invoice`, {
        token: token ?? undefined,
        filename: `Facture-${numero}.pdf`,
      });
    } catch (err) {
      setInvoiceError(err instanceof ApiError ? err.message : t('Téléchargement impossible'));
    }
  };

  if (missing)
    return (
      <div className="container-site py-16 text-center">
        <T>{'Commande introuvable.'}</T>{' '}
        <Link href="/compte" className="text-brand-dark font-semibold">
          <T>{'Mes commandes'}</T>
        </Link>
      </div>
    );
  if (!order)
    return (
      <div className="container-site py-10">
        <div className="bg-surface h-72 animate-pulse rounded-2xl" />
      </div>
    );

  const history = [...order.history].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  return (
    <div className="container-site flex flex-col gap-6 pt-7 pb-18">
      <Link
        href="/compte?onglet=commandes"
        className="text-brand-dark flex min-h-11 items-center self-start text-sm font-semibold"
      >
        <T>{'← Mes commandes'}</T>
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-[32px] font-bold">
          <T>{'Commande'}</T> {order.number}
        </h1>
        <span
          className={cn(
            'inline-flex h-8 items-center rounded-full px-3.5 text-sm font-semibold',
            STATUS[order.status]?.cls,
          )}
        >
          {STATUS[order.status]?.label}
        </span>
        {['confirmee', 'en_preparation', 'en_livraison', 'livree'].includes(order.status) && (
          <Button variant="outline" size="sm" className="ms-auto" onClick={invoice}>
            <FileDown className="size-4" /> <T>{'Facture PDF'}</T>
          </Button>
        )}
      </div>
      {invoiceError && <Alert>{invoiceError}</Alert>}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="border-line rounded-[14px] border p-6">
          <ul className="divide-line divide-y">
            {order.items.map((i, k) => (
              <li key={k} className="flex justify-between gap-4 py-3.5 text-[15px]">
                <span>
                  <strong>{i.product_name}</strong>
                  {i.variant_label && <span className="text-muted block text-sm">{i.variant_label}</span>}
                  <span className="text-muted block text-sm">
                    {formatDT(i.unit_price)} × {i.quantity}
                  </span>
                </span>
                <span className="font-semibold whitespace-nowrap">{formatDT(i.line_total)}</span>
              </li>
            ))}
          </ul>
          <div className="border-line mt-3 flex flex-col gap-2 border-t pt-4 text-[15px]">
            <div className="flex justify-between text-[#555]">
              <span>
                <T>{'Sous-total'}</T>
              </span>
              <span>{formatDT(order.subtotal)}</span>
            </div>
            {Number(order.discount) > 0 && (
              <div className="text-success flex justify-between">
                <span>
                  <T>{'Remise'}</T>
                </span>
                <span>− {formatDT(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#555]">
              <span>
                <T>{'Livraison'}</T>
              </span>
              <span>{formatDT(order.shipping_fee)}</span>
            </div>
            <div className="font-display flex justify-between text-lg font-bold">
              <span>
                <T>{'Total'}</T>
              </span>
              <span>{formatDT(order.total)}</span>
            </div>
          </div>
        </section>
        <aside className="flex flex-col gap-5">
          <div className="border-line rounded-[14px] border p-6 text-[15px] leading-relaxed">
            <h2 className="mb-2 text-lg font-semibold">
              <T>{'Livraison'}</T>
            </h2>
            {order.delivery_mode === 'magasin' ? (
              t('Retrait en magasin')
            ) : (
              <>
                {order.address}
                <br />
                {order.city}, {order.governorate?.name} {order.postal_code}
              </>
            )}
          </div>
          <div className="border-line rounded-[14px] border p-6">
            <h2 className="mb-3 text-lg font-semibold">
              <T>{'Suivi'}</T>
            </h2>
            <ol className="flex flex-col gap-3 text-sm">
              {history.map((h, k) => (
                <li key={k} className="flex justify-between gap-3">
                  <span className="font-medium">{STATUS[h.status]?.label ?? h.status}</span>
                  <span className="text-muted">
                    {new Date(h.created_at).toLocaleString('fr-TN', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
      {reviewable.length > 0 && (
        <ReviewForms
          items={reviewable}
          send={(body) =>
            api(`/me/orders/${numero}/reviews`, {
              method: 'POST',
              body: JSON.stringify(body),
              token: token ?? undefined,
            })
          }
        />
      )}
    </div>
  );
}
