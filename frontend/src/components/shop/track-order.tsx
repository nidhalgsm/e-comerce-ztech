'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { cn, formatDT } from '@/lib/utils';
import { Button } from '@/components/ui/button';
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
  const params = useSearchParams();
  const [number, setNumber] = useState(params.get('commande') ?? '');
  const [phone, setPhone] = useState('');
  const [data, setData] = useState<Tracked | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
      setError(err instanceof ApiError ? err.message : 'Recherche impossible, réessayez');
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
          label="Numéro de commande"
          name="track_number"
          required
          placeholder="Ex. ZT-000123"
          value={number}
          onChange={(e) => setNumber(e.target.value.toUpperCase())}
        />
        <Field
          label="Téléphone utilisé"
          name="track_phone"
          type="tel"
          required
          placeholder="22 123 456"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Button type="submit" disabled={busy || !number || !phone}>
          {busy ? 'Recherche…' : 'Voir le suivi'}
        </Button>
      </form>
      {error && <Alert>{error}</Alert>}
      {data && (
        <div className="bg-surface flex flex-col gap-4 rounded-xl p-4">
          <p className="text-sm">
            <strong>{data.number}</strong> · {formatDT(data.total)} ·{' '}
            {data.delivery_mode === 'magasin' ? 'Retrait en magasin' : 'Livraison à domicile'}
          </p>
          {closed ? (
            <Alert>
              {data.status === 'annulee'
                ? 'Cette commande a été annulée.'
                : 'Cette commande a été retournée.'}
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
                    <span className="flex-1">{label}</span>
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
        </div>
      )}
    </div>
  );
}
