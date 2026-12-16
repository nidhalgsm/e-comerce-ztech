'use client';

import { useEffect, useState } from 'react';
import { FileDown } from 'lucide-react';
import { downloadFile } from '@/lib/download';
import { ReviewForms, type ReviewableItem } from '@/components/product/reviews';
import { useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { cn, formatDT } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { T, useT } from '@/lib/i18n/client';
import { Alert, Field } from '@/components/ui/field';

const STEPS = [
  ['nouvelle', 'Commande reçue'],
  ['confirmee', 'Confirmée'],
  ['en_preparation', 'En préparation'],
  ['en_livraison', 'En cours de livraison'],
  ['livree', 'Livrée'],
] as const;

interface Tracked {
  number: string;
  status: string;
  created_at: string;
  total: number;
  delivery_mode: 'domicile' | 'magasin';
  items: { name: string; variant: string | null; quantity: number }[];
  history: { status: string; at: string }[];
}

export function TrackOrder() {
  const t = useT();
  const params = useSearchParams();
  const [number, setNumber] = useState(params.get('commande') ?? '');
  const [phone, setPhone] = useState('');
  const [data, setData] = useState<Tracked | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reviewable, setReviewable] = useState<ReviewableItem[]>([]);
  const [invoiceError, setInvoiceError] = useState('');

  useEffect(() => {
    if (data?.status !== 'livree') return;
    let alive = true;
    api<{ items: ReviewableItem[] }>('/reviews/eligible', {
      method: 'POST',
      body: JSON.stringify({ number: data.number, phone }),
    })
      .then((r) => alive && setReviewable(r.items))
      .catch(() => alive && setReviewable([]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recharger seulement quand la commande change
  }, [data?.number, data?.status]);

  const invoice = async () => {
    setInvoiceError('');
    try {
      await downloadFile('/orders/track/invoice', {
        method: 'POST',
        body: { number: data!.number, phone },
        filename: `Facture-${data!.number}.pdf`,
      });
    } catch (err) {
      setInvoiceError(err instanceof ApiError ? err.message : t('Téléchargement impossible'));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setData(
        await api<Tracked>('/orders/track', { method: 'POST', body: JSON.stringify({ number, phone }) }),
      );
    } catch (err) {
      setData(null);
      setError(err instanceof ApiError ? err.message : t('Recherche impossible, réessayez'));
    } finally {
      setBusy(false);
    }
  };

  const closed = data && ['annulee', 'retournee'].includes(data.status);
  const reached = (s: string) => data?.history.some((h) => h.status === s);
  const when = (s: string) => {
    const h = data?.history.filter((x) => x.status === s).at(-1);
    return h
      ? new Date(h.at).toLocaleDateString('fr-TN', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : null;
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label={t('Numéro de commande')}
          name="track_number"
          required
          placeholder={t('Ex. ZT-000123')}
          value={number}
          onChange={(e) => setNumber(e.target.value.toUpperCase())}
        />
        <Field
          label={t('Téléphone utilisé')}
          name="track_phone"
          type="tel"
          required
          placeholder="22 123 456"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Button type="submit" disabled={busy || !number || !phone}>
          {busy ? t('Recherche…') : t('Voir le suivi')}
        </Button>
      </form>
      {error && <Alert>{error}</Alert>}
      {data && (
        <div className="bg-surface flex flex-col gap-4 rounded-xl p-4">
          <p className="text-sm">
            <strong>{data.number}</strong> · {formatDT(data.total)} ·{' '}
            {data.delivery_mode === 'magasin' ? t('Retrait en magasin') : t('Livraison à domicile')}
          </p>
          {closed ? (
            <Alert>
              {data.status === 'annulee'
                ? t('Cette commande a été annulée.')
                : t('Cette commande a été retournée.')}
            </Alert>
          ) : (
            <ol className="flex flex-col gap-3.5">
              {STEPS.map(([s, label]) => {
                const done = reached(s) || data.status === s;
                const current = data.status === s;
                return (
                  <li
                    key={s}
                    className={cn(
                      'flex items-center gap-3 text-sm',
                      current && 'font-semibold',
                      !done && 'text-muted',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-6 shrink-0 place-items-center rounded-full text-xs',
                        current ? 'bg-brand-dark text-white' : done ? 'bg-success text-white' : 'bg-white',
                      )}
                    >
                      {done && !current ? '✓' : ''}
                    </span>
                    <span className="flex-1">{t(label)}</span>
                    {when(s) && <span className="text-muted text-xs font-normal">{when(s)}</span>}
                  </li>
                );
              })}
            </ol>
          )}
          <ul className="border-line border-t pt-3 text-sm text-[#555]">
            {data.items.map((i, k) => (
              <li key={k}>
                {i.name}
                {i.variant ? ` (${i.variant})` : ''} × {i.quantity}
              </li>
            ))}
          </ul>
          {['confirmee', 'en_preparation', 'en_livraison', 'livree'].includes(data.status) && (
            <Button variant="outline" size="sm" className="self-start" onClick={invoice}>
              <FileDown className="size-4" /> <T>{'Télécharger la facture'}</T>
            </Button>
          )}
          {invoiceError && <Alert>{invoiceError}</Alert>}
        </div>
      )}
      {data?.status === 'livree' && reviewable.length > 0 && (
        <ReviewForms
          items={reviewable}
          send={(body) =>
            api('/reviews', { method: 'POST', body: JSON.stringify({ ...body, number: data.number, phone }) })
          }
        />
      )}
    </div>
  );
}
