'use client';

import { use, useState } from 'react';
import { FileDown, MessageCircle, Phone, Printer } from 'lucide-react';
import { formatDT } from '@/lib/utils';
import { API_URL } from '@/lib/api';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import { Card, PageHeader, Skeleton, shortDate, textareaClass, inputClass } from '@/components/admin/ui';
import { OrderBadge, STATUS, type OrderStatus } from '@/components/admin/order-status';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  created_at: string;
  first_name: string;
  last_name: string;
  phone: string;
  phone2: string | null;
  email: string | null;
  user_id: string | null;
  delivery_mode: 'domicile' | 'magasin';
  governorate: { name: string } | null;
  city: string | null;
  address: string | null;
  postal_code: string | null;
  landmark: string | null;
  note: string | null;
  internal_note: string | null;
  subtotal: number;
  shipping_fee: number;
  discount: number;
  total: number;
  promo: { code: string } | null;
  items: {
    id: string;
    product_name: string;
    variant_label: string | null;
    unit_price: number;
    quantity: number;
    line_total: number;
  }[];
  history: {
    status: OrderStatus;
    note: string | null;
    created_at: string;
    by: { first_name: string | null; last_name: string | null } | null;
  }[];
}

/** Étape suivante proposée en un clic. */
const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  nouvelle: { status: 'confirmee', label: 'Confirmer la commande' },
  confirmee: { status: 'en_preparation', label: 'Passer en préparation' },
  en_preparation: { status: 'en_livraison', label: 'Remettre au livreur' },
  en_livraison: { status: 'livree', label: 'Marquer comme livrée' },
};
const NOTIFIED: OrderStatus[] = ['confirmee', 'en_livraison', 'annulee'];

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { call, toast, token } = useAdmin();
  const { data: order, setData, error } = useAdminData<Order>(`/orders/${id}`);
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [internal, setInternal] = useState<string | null>(null);

  if (error) return <Alert>{error}</Alert>;
  if (!order) return <Skeleton className="h-[70vh]" />;

  const closed = order.status === 'annulee' || order.status === 'retournee';
  const next = NEXT[order.status];

  const changeStatus = async (status: OrderStatus) => {
    if (
      status === 'annulee' &&
      !window.confirm(`Annuler la commande ${order.number} ? Le stock sera remis en vente.`)
    )
      return;
    if (
      status === 'retournee' &&
      !window.confirm(`Enregistrer le retour de ${order.number} ? Le stock sera remis en vente.`)
    )
      return;
    setBusy(true);
    try {
      const o = await call<Order>(`/orders/${order.id}/status`, {
        method: 'PATCH',
        body: { status, note: note.trim() || undefined, notify },
      });
      setData(o);
      setNote('');
      toast(`Commande ${o.number} : ${STATUS[status]!.label}`);
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveInternal = async () => {
    try {
      const o = await call<Order>(`/orders/${order.id}`, {
        method: 'PATCH',
        body: { internal_note: internal?.trim() || null },
      });
      setData(o);
      setInternal(null);
      toast('Note enregistrée');
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  // La fenêtre est ouverte avant l’appel pour ne pas être bloquée par le navigateur
  const openWhatsapp = async () => {
    const w = window.open('', '_blank');
    try {
      const { url } = await call<{ url: string }>(`/orders/${order.id}/whatsapp`);
      if (w) w.location.href = url;
    } catch (e) {
      w?.close();
      toast(errorText(e), 'error');
    }
  };
  const print = async () => {
    const w = window.open('', '_blank');
    try {
      const res = await fetch(`${API_URL}/admin/orders/${order.id}/print`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const html = await res.text();
      if (w) {
        w.document.open();
        w.document.write(html);
        w.document.close();
      }
    } catch {
      w?.close();
      toast('Impression impossible', 'error');
    }
  };

  const invoice = async () => {
    const w = window.open('', '_blank');
    try {
      const res = await fetch(`${API_URL}/admin/orders/${order.id}/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Facture impossible');
      const url = URL.createObjectURL(await res.blob());
      if (w) w.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      w?.close();
      toast(e instanceof Error && e.message ? e.message : 'Facture impossible', 'error');
    }
  };

  return (
    <>
      <PageHeader
        back={{ href: '/admin/commandes', label: 'Commandes' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Commande {order.number} <OrderBadge status={order.status} />
          </span>
        }
        subtitle={`Passée le ${shortDate(order.created_at)}${order.user_id ? ' · client avec compte' : ' · sans compte'}`}
      >
        <Button variant="whatsapp" size="sm" onClick={openWhatsapp}>
          <MessageCircle className="size-4" /> WhatsApp
        </Button>
        <Button variant="outline" size="sm" onClick={print}>
          <Printer className="size-4" /> Bon de livraison
        </Button>
        {!closed && (
          <Button variant="outline" size="sm" onClick={invoice}>
            <FileDown className="size-4" /> Facture PDF
          </Button>
        )}
      </PageHeader>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card title="Suivi de la commande">
            {closed ? (
              <p className="text-muted text-[15px]">Commande clôturée : plus aucun changement possible.</p>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="st-note" className="text-sm font-medium">
                    Note pour l’historique <span className="text-muted font-normal">(facultatif)</span>
                  </label>
                  <input
                    id="st-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={300}
                    placeholder="Ex. confirmée par téléphone, livreur Aramex…"
                    className={inputClass}
                  />
                </div>
                {order.email && (
                  <label className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={notify}
                      onChange={(e) => setNotify(e.target.checked)}
                      className="accent-brand-dark size-[18px]"
                    />
                    Prévenir le client par e-mail ({order.email})
                  </label>
                )}
                <div className="flex flex-wrap gap-2.5">
                  {next && (
                    <Button onClick={() => changeStatus(next.status)} disabled={busy}>
                      {next.label}
                    </Button>
                  )}
                  {order.status === 'livree' ? (
                    <Button variant="outline" onClick={() => changeStatus('retournee')} disabled={busy}>
                      Enregistrer un retour
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => changeStatus('annulee')}
                      disabled={busy}
                      className="text-red-700"
                    >
                      Annuler la commande
                    </Button>
                  )}
                </div>
                {order.email && notify && next && NOTIFIED.includes(next.status) && (
                  <p className="text-muted text-[13px]">
                    Un e-mail est envoyé au client pour : confirmée, en livraison, annulée.
                  </p>
                )}
              </div>
            )}
            <ol className="border-line mt-5 flex flex-col gap-3 border-t pt-4">
              {order.history.map((h, i) => (
                <li key={i} className="flex flex-wrap items-start justify-between gap-2 text-sm">
                  <span>
                    <span className="font-semibold">{STATUS[h.status]?.label}</span>
                    {h.by && (
                      <span className="text-muted">
                        {' '}
                        · par {[h.by.first_name, h.by.last_name].filter(Boolean).join(' ')}
                      </span>
                    )}
                    {h.note && <span className="block text-[#555]">{h.note}</span>}
                  </span>
                  <span className="text-muted">{shortDate(h.created_at)}</span>
                </li>
              ))}
            </ol>
          </Card>

          <Card title={`Articles (${order.items.reduce((s, i) => s + i.quantity, 0)})`}>
            <ul className="divide-line divide-y">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 py-3 text-[15px]">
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
            <dl className="border-line mt-2 flex flex-col gap-2 border-t pt-4 text-[15px]">
              <div className="flex justify-between text-[#555]">
                <dt>Sous-total</dt>
                <dd>{formatDT(order.subtotal)}</dd>
              </div>
              {Number(order.discount) > 0 && (
                <div className="text-success flex justify-between">
                  <dt>Remise {order.promo && `(${order.promo.code})`}</dt>
                  <dd>− {formatDT(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[#555]">
                <dt>Livraison</dt>
                <dd>{formatDT(order.shipping_fee)}</dd>
              </div>
              <div className="font-display flex justify-between text-lg font-bold">
                <dt>Total à encaisser</dt>
                <dd>{formatDT(order.total)}</dd>
              </div>
            </dl>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card title="Client">
            <p className="text-[15px] font-semibold">
              {order.first_name} {order.last_name}
            </p>
            <div className="mt-2 flex flex-col gap-1.5 text-[15px]">
              <a
                href={`tel:${order.phone}`}
                className="text-brand-dark flex items-center gap-2 font-semibold"
              >
                <Phone className="size-4" />
                {order.phone}
              </a>
              {order.phone2 && (
                <a href={`tel:${order.phone2}`} className="flex items-center gap-2">
                  <Phone className="size-4" />
                  {order.phone2}
                </a>
              )}
              {order.email && (
                <a href={`mailto:${order.email}`} className="break-all text-[#555]">
                  {order.email}
                </a>
              )}
            </div>
          </Card>
          <Card title="Livraison">
            {order.delivery_mode === 'magasin' ? (
              <p className="text-[15px]">Retrait en magasin</p>
            ) : (
              <address className="text-[15px] leading-relaxed not-italic">
                {order.address}
                <br />
                {order.city} {order.postal_code}, {order.governorate?.name}
                {order.landmark && (
                  <>
                    <br />
                    <span className="text-muted">Repère : {order.landmark}</span>
                  </>
                )}
              </address>
            )}
            {order.note && (
              <p className="bg-surface mt-3 rounded-lg p-3 text-sm">
                <strong>Note du client :</strong> {order.note}
              </p>
            )}
          </Card>
          <Card
            title="Note interne"
            actions={<span className="text-muted text-[13px]">Visible seulement par l’équipe</span>}
          >
            <label htmlFor="internal" className="sr-only">
              Note interne
            </label>
            <textarea
              id="internal"
              rows={4}
              value={internal ?? order.internal_note ?? ''}
              onChange={(e) => setInternal(e.target.value)}
              className={textareaClass}
              placeholder="Ex. client à rappeler après 18h"
            />
            {internal !== null && (
              <Button size="sm" className="mt-3" onClick={saveInternal}>
                Enregistrer la note
              </Button>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
