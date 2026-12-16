'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BellRing, Check, MessageCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import { Badge, Empty, PageHeader, Skeleton, shortDate } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

type Status = 'attente' | 'prevenu' | 'annule';
interface AlertRow {
  id: string;
  channel: 'whatsapp' | 'email';
  contact: string;
  name: string | null;
  created_at: string;
  notified_at: string | null;
  variant: { color_name: string | null; storage_gb: number | null } | null;
}
interface Group {
  product: { id: string; name: string; slug: string; status: string; total_stock: number };
  available: boolean;
  alerts: AlertRow[];
}
interface NotifyResult {
  emailed: number;
  emailConfigured: boolean;
  whatsapp: { id: string; contact: string; name: string | null; url: string }[];
}

export default function StockAlertsPage() {
  const { call, toast } = useAdmin();
  const [status, setStatus] = useState<Status>('attente');
  const { data, error, reload } = useAdminData<Group[]>(`/stock-alerts?status=${status}`);
  const [wa, setWa] = useState<Record<string, NotifyResult['whatsapp']>>({});

  const notify = async (g: Group) => {
    try {
      const r = await call<NotifyResult>(`/stock-alerts/notify/${g.product.id}`, { method: 'POST' });
      setWa((m) => ({ ...m, [g.product.id]: r.whatsapp }));
      toast(
        r.emailed
          ? r.emailConfigured
            ? `${r.emailed} e-mail(s) envoyé(s)`
            : `${r.emailed} alerte(s) e-mail marquée(s) : configurez Resend pour l’envoi réel`
          : r.whatsapp.length
            ? 'Prévenez maintenant les clients WhatsApp'
            : 'Aucun client à prévenir',
      );
      if (!r.whatsapp.length) reload();
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };
  const mark = async (id: string, next: Status, productId?: string) => {
    try {
      await call(`/stock-alerts/${id}`, { method: 'PATCH', body: { status: next } });
      if (productId) setWa((m) => ({ ...m, [productId]: (m[productId] ?? []).filter((x) => x.id !== id) }));
      reload();
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Alertes de stock"
        subtitle="Clients qui ont demandé « Prévenez-moi » sur un produit épuisé ou en arrivage."
      />
      <div className="mb-5 flex gap-1.5" role="tablist" aria-label="Filtrer les alertes">
        {(
          [
            ['attente', 'En attente'],
            ['prevenu', 'Prévenus'],
            ['annule', 'Annulées'],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={status === v}
            onClick={() => setStatus(v)}
            className={cn(
              'h-10 rounded-full border px-4 text-sm font-medium',
              status === v ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink bg-white',
            )}
          >
            {l}
          </button>
        ))}
      </div>
      {error && <Alert>{error}</Alert>}
      {!data && !error && <Skeleton className="h-60" />}
      {data?.length === 0 && <Empty>Aucune alerte dans cette liste.</Empty>}
      <ul className="flex flex-col gap-4">
        {data?.map((g) => (
          <li
            key={g.product.id}
            className="border-line flex flex-col gap-4 rounded-[14px] border bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/admin/produits/${g.product.id}`}
                  className="text-lg font-semibold hover:underline"
                >
                  {g.product.name}
                </Link>
                <Badge className={g.available ? 'bg-[#ecfdf3] text-[#15803d]' : 'bg-surface text-muted'}>
                  {g.available ? `Disponible (${g.product.total_stock} en stock)` : 'Pas encore disponible'}
                </Badge>
                <span className="text-muted text-sm">{g.alerts.length} client(s)</span>
              </div>
              {status === 'attente' && (
                <Button size="sm" disabled={!g.available} onClick={() => notify(g)}>
                  <BellRing className="size-4" /> Prévenir les clients
                </Button>
              )}
            </div>
            {(wa[g.product.id]?.length ?? 0) > 0 && (
              <div className="bg-surface flex flex-col gap-2 rounded-xl p-3">
                <p className="text-sm font-semibold">
                  Clients WhatsApp : un clic par client, puis « Prévenu »
                </p>
                {wa[g.product.id]!.map((w) => (
                  <div key={w.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="min-w-40">
                      {w.name ? `${w.name} · ` : ''}
                      {w.contact}
                    </span>
                    <a
                      href={w.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#15803d]"
                    >
                      <MessageCircle className="size-4" /> Ouvrir WhatsApp
                    </a>
                    <Button size="sm" variant="outline" onClick={() => mark(w.id, 'prevenu', g.product.id)}>
                      <Check className="size-4" /> Prévenu
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <ul className="divide-line divide-y text-sm">
              {g.alerts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="w-20 font-medium">{a.channel === 'whatsapp' ? 'WhatsApp' : 'E-mail'}</span>
                  <span className="min-w-44">{a.contact}</span>
                  <span className="text-muted">{a.name ?? ''}</span>
                  {a.variant && (
                    <span className="text-muted">
                      {[a.variant.color_name, a.variant.storage_gb && `${a.variant.storage_gb} Go`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                  <span className="text-muted ml-auto">
                    {shortDate(status === 'prevenu' && a.notified_at ? a.notified_at : a.created_at)}
                  </span>
                  {status === 'attente' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Annuler l’alerte"
                      onClick={() => mark(a.id, 'annule')}
                    >
                      <X className="size-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  );
}
