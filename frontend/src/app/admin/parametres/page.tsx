'use client';

import { useState } from 'react';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import { Card, PageHeader, Skeleton, TextInput, Toggle } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';

type Settings = {
  store?: {
    name: string;
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    hours: string;
    map_url?: string | null;
    map_query?: string | null;
  };
  orders?: { allow_preorder: boolean; notify_email?: string; low_stock_threshold?: number };
  social?: {
    facebook?: string | null;
    instagram?: string | null;
    tiktok?: string | null;
    youtube?: string | null;
  };
  home?: { slider_autoplay_seconds: number };
  invoice?: {
    legal_name?: string;
    tax_id?: string;
    rc?: string;
    address?: string;
    vat_rate?: number;
    stamp_duty?: number;
    footer?: string;
  };
};

/** Les valeurs d’exemple du seed (« [VOTRE NUMÉRO] ») sont affichées vides. */
const clean = (v: unknown) => (typeof v === 'string' && !v.startsWith('[') ? v : '');

export default function SettingsPage() {
  const { data } = useAdminData<Settings>('/settings');
  return data ? <SettingsForm data={data} /> : <Skeleton className="h-[60vh]" />;
}

function SettingsForm({ data }: { data: Settings }) {
  const { call, toast } = useAdmin();
  const s = data.store;
  const [store, setStore] = useState({
    name: clean(s?.name) || 'Z.TECH',
    phone: clean(s?.phone),
    whatsapp: clean(s?.whatsapp),
    email: clean(s?.email),
    address: clean(s?.address),
    hours: clean(s?.hours),
    map_url: clean(s?.map_url),
    map_query: clean(s?.map_query),
  });
  const [orders, setOrders] = useState({
    allow_preorder: Boolean(data.orders?.allow_preorder),
    notify_email: clean(data.orders?.notify_email),
    low_stock_threshold: String(data.orders?.low_stock_threshold ?? 2),
  });
  const [social, setSocial] = useState({
    facebook: clean(data.social?.facebook),
    instagram: clean(data.social?.instagram),
    tiktok: clean(data.social?.tiktok),
    youtube: clean(data.social?.youtube),
  });
  const [autoplay, setAutoplay] = useState(String(data.home?.slider_autoplay_seconds ?? 5));
  const [invoice, setInvoice] = useState({
    legal_name: clean(data.invoice?.legal_name),
    tax_id: clean(data.invoice?.tax_id),
    rc: clean(data.invoice?.rc),
    address: clean(data.invoice?.address),
    vat_rate: String(data.invoice?.vat_rate ?? 19),
    stamp_duty: String(data.invoice?.stamp_duty ?? 0),
    footer: clean(data.invoice?.footer),
  });
  const num = (v: string) => Number(v.replace(',', '.')) || 0;

  const put = async (key: string, body: unknown, label: string) => {
    try {
      await call(`/settings/${key}`, { method: 'PUT', body });
      toast(`${label} enregistré${label.endsWith('s') ? 's' : ''}`);
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Paramètres"
        subtitle="Coordonnées affichées sur le site, commandes et réseaux sociaux."
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card title="Magasin et coordonnées">
          <div className="flex flex-col gap-4">
            <TextInput
              id="st-name"
              label="Nom de la boutique"
              value={store.name}
              onChange={(e) => setStore({ ...store, name: e.target.value })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                id="st-phone"
                label="Téléphone"
                placeholder="+216 71 000 000"
                value={store.phone}
                onChange={(e) => setStore({ ...store, phone: e.target.value })}
              />
              <TextInput
                id="st-wa"
                label="Numéro WhatsApp"
                hint="Avec l’indicatif, sans + (ex. 21698000000)"
                inputMode="numeric"
                value={store.whatsapp}
                onChange={(e) => setStore({ ...store, whatsapp: e.target.value.replace(/\D/g, '') })}
              />
            </div>
            <TextInput
              id="st-email"
              label="E-mail de contact"
              type="email"
              value={store.email}
              onChange={(e) => setStore({ ...store, email: e.target.value })}
            />
            <TextInput
              id="st-addr"
              label="Adresse du magasin"
              value={store.address}
              onChange={(e) => setStore({ ...store, address: e.target.value })}
            />
            <TextInput
              id="st-hours"
              label="Horaires"
              placeholder="Lun–Sam 9h–19h"
              value={store.hours}
              onChange={(e) => setStore({ ...store, hours: e.target.value })}
            />
            <TextInput
              id="st-map"
              label="Lien Google Maps (bouton « Itinéraire »)"
              type="url"
              hint="Facultatif. Dans Google Maps : Partager › Copier le lien."
              value={store.map_url}
              onChange={(e) => setStore({ ...store, map_url: e.target.value })}
            />
            <TextInput
              id="st-mapq"
              label="Position sur la carte"
              hint="Adresse précise ou coordonnées GPS (ex. 36.8065, 10.1815). Vide = adresse du magasin."
              value={store.map_query}
              onChange={(e) => setStore({ ...store, map_query: e.target.value })}
            />
            <Button
              className="self-start"
              onClick={() =>
                put(
                  'store',
                  {
                    ...store,
                    map_url: store.map_url.trim() || null,
                    map_query: store.map_query.trim() || null,
                  },
                  'Magasin',
                )
              }
            >
              Enregistrer
            </Button>
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Commandes">
            <div className="flex flex-col gap-4">
              <Toggle
                label="Accepter les commandes des produits « En arrivage »"
                checked={orders.allow_preorder}
                onChange={(v) => setOrders({ ...orders, allow_preorder: v })}
              />
              <TextInput
                id="or-mail"
                label="E-mail qui reçoit les nouvelles commandes"
                type="email"
                value={orders.notify_email}
                onChange={(e) => setOrders({ ...orders, notify_email: e.target.value })}
              />
              <TextInput
                id="or-low"
                label="Alerte « stock faible » à partir de"
                hint="Nombre de pièces restantes"
                inputMode="numeric"
                value={orders.low_stock_threshold}
                onChange={(e) =>
                  setOrders({ ...orders, low_stock_threshold: e.target.value.replace(/\D/g, '') })
                }
              />
              <Button
                className="self-start"
                onClick={() =>
                  put(
                    'orders',
                    {
                      allow_preorder: orders.allow_preorder,
                      notify_email: orders.notify_email.trim() || undefined,
                      low_stock_threshold: Number(orders.low_stock_threshold) || 0,
                    },
                    'Paramètres de commande',
                  )
                }
              >
                Enregistrer
              </Button>
            </div>
          </Card>

          <Card title="Réseaux sociaux">
            <div className="flex flex-col gap-4">
              <p className="text-muted text-sm">
                Les logos s’affichent en haut et en bas du site. WhatsApp utilise le numéro WhatsApp du
                magasin.
              </p>
              {(
                [
                  ['facebook', 'Facebook', 'https://facebook.com/…'],
                  ['instagram', 'Instagram', 'https://instagram.com/…'],
                  ['tiktok', 'TikTok', 'https://tiktok.com/@…'],
                  ['youtube', 'YouTube', 'https://youtube.com/@…'],
                ] as const
              ).map(([k, label, placeholder]) => (
                <TextInput
                  key={k}
                  id={`so-${k}`}
                  label={label}
                  type="url"
                  placeholder={placeholder}
                  value={social[k]}
                  onChange={(e) => setSocial({ ...social, [k]: e.target.value })}
                />
              ))}
              <Button
                className="self-start"
                onClick={() =>
                  put(
                    'social',
                    Object.fromEntries(Object.entries(social).map(([k, v]) => [k, v.trim() || null])),
                    'Réseaux sociaux',
                  )
                }
              >
                Enregistrer
              </Button>
            </div>
          </Card>

          <Card title="Facture">
            <div className="flex flex-col gap-4">
              <p className="text-muted text-sm">
                Informations imprimées sur les factures PDF. Les prix du site sont TTC : la facture en déduit
                le HT et la TVA. Faites vérifier ces réglages par votre comptable.
              </p>
              <TextInput
                id="in-name"
                label="Raison sociale"
                placeholder="Z.TECH SARL"
                value={invoice.legal_name}
                onChange={(e) => setInvoice({ ...invoice, legal_name: e.target.value })}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  id="in-mf"
                  label="Matricule fiscal"
                  value={invoice.tax_id}
                  onChange={(e) => setInvoice({ ...invoice, tax_id: e.target.value })}
                />
                <TextInput
                  id="in-rc"
                  label="Registre de commerce"
                  value={invoice.rc}
                  onChange={(e) => setInvoice({ ...invoice, rc: e.target.value })}
                />
              </div>
              <TextInput
                id="in-addr"
                label="Adresse du siège"
                hint="Vide = adresse du magasin"
                value={invoice.address}
                onChange={(e) => setInvoice({ ...invoice, address: e.target.value })}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  id="in-vat"
                  label="Taux de TVA (%)"
                  inputMode="decimal"
                  value={invoice.vat_rate}
                  onChange={(e) => setInvoice({ ...invoice, vat_rate: e.target.value })}
                />
                <TextInput
                  id="in-stamp"
                  label="Droit de timbre (DT)"
                  hint="0 = pas de timbre"
                  inputMode="decimal"
                  value={invoice.stamp_duty}
                  onChange={(e) => setInvoice({ ...invoice, stamp_duty: e.target.value })}
                />
              </div>
              <TextInput
                id="in-foot"
                label="Mention en bas de facture"
                placeholder="Merci pour votre confiance."
                value={invoice.footer}
                onChange={(e) => setInvoice({ ...invoice, footer: e.target.value })}
              />
              <Button
                className="self-start"
                onClick={() =>
                  put(
                    'invoice',
                    {
                      legal_name: invoice.legal_name.trim() || undefined,
                      tax_id: invoice.tax_id.trim() || undefined,
                      rc: invoice.rc.trim() || undefined,
                      address: invoice.address.trim() || undefined,
                      vat_rate: Math.min(30, num(invoice.vat_rate)),
                      stamp_duty: Math.min(10, num(invoice.stamp_duty)),
                      footer: invoice.footer.trim() || undefined,
                    },
                    'Facture',
                  )
                }
              >
                Enregistrer
              </Button>
            </div>
          </Card>

          <Card title="Accueil">
            <div className="flex flex-wrap items-end gap-4">
              <TextInput
                id="ho-auto"
                label="Défilement du slider (secondes)"
                hint="Entre 2 et 30"
                inputMode="numeric"
                value={autoplay}
                onChange={(e) => setAutoplay(e.target.value.replace(/\D/g, ''))}
                className="w-56"
              />
              <Button
                onClick={() =>
                  put(
                    'home',
                    { slider_autoplay_seconds: Math.min(30, Math.max(2, Number(autoplay) || 5)) },
                    'Accueil',
                  )
                }
              >
                Enregistrer
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
