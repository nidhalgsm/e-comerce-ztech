'use client';

import { useState } from 'react';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import {
  Card,
  PageHeader,
  Skeleton,
  Table,
  TextInput,
  Toggle,
  inputClass,
  td,
  th,
  toNumber,
} from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface Shipping {
  default_fee: number;
  free_from: number | null;
  delay_grand_tunis: string;
  delay_other: string;
  store_pickup: boolean;
}
interface Gov {
  id: number;
  name: string;
  shipping_fee: number | null;
  delivery_days: string | null;
  is_active: boolean;
}

const num = (n: number | null | undefined) =>
  n === null || n === undefined ? '' : String(n).replace('.', ',');

function ShippingRules({ initial }: { initial: Partial<Shipping> }) {
  const { call, toast } = useAdmin();
  const [form, setForm] = useState({
    default_fee: num(initial.default_fee),
    free_from: num(initial.free_from),
    delay_grand_tunis: initial.delay_grand_tunis ?? '',
    delay_other: initial.delay_other ?? '',
    store_pickup: initial.store_pickup ?? true,
  });
  const [err, setErr] = useState('');

  const saveSettings = async () => {
    setErr('');
    try {
      await call('/settings/shipping', {
        method: 'PUT',
        body: {
          default_fee: toNumber(form.default_fee) ?? 0,
          free_from: toNumber(form.free_from),
          delay_grand_tunis: form.delay_grand_tunis.trim(),
          delay_other: form.delay_other.trim(),
          store_pickup: form.store_pickup,
        },
      });
      toast('Livraison enregistrée');
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {err && <Alert>{err}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput
          id="sh-fee"
          label="Frais de livraison par défaut (DT)"
          inputMode="decimal"
          value={form.default_fee}
          onChange={(e) => setForm({ ...form, default_fee: e.target.value })}
        />
        <TextInput
          id="sh-free"
          label="Livraison offerte à partir de (DT)"
          hint="Vide = jamais offerte"
          inputMode="decimal"
          value={form.free_from}
          onChange={(e) => setForm({ ...form, free_from: e.target.value })}
        />
        <TextInput
          id="sh-gt"
          label="Délai Grand Tunis"
          placeholder="Ex. 24–48 h"
          value={form.delay_grand_tunis}
          onChange={(e) => setForm({ ...form, delay_grand_tunis: e.target.value })}
        />
        <TextInput
          id="sh-other"
          label="Délai autres gouvernorats"
          placeholder="Ex. 48–72 h"
          value={form.delay_other}
          onChange={(e) => setForm({ ...form, delay_other: e.target.value })}
        />
      </div>
      <Toggle
        label="Proposer le retrait gratuit en magasin"
        checked={form.store_pickup}
        onChange={(v) => setForm({ ...form, store_pickup: v })}
      />
      <Button className="self-start" onClick={saveSettings}>
        Enregistrer
      </Button>
    </div>
  );
}

export default function ShippingPage() {
  const { call, toast } = useAdmin();
  const settings = useAdminData<Record<string, unknown>>('/settings');
  const govs = useAdminData<Gov[]>('/governorates');
  const [edits, setEdits] = useState<Record<number, { fee: string; days: string }>>({});

  const patchGov = async (
    g: Gov,
    body: Partial<Pick<Gov, 'shipping_fee' | 'delivery_days' | 'is_active'>>,
  ) => {
    try {
      const updated = await call<Gov>(`/governorates/${g.id}`, { method: 'PATCH', body });
      govs.setData((d) => d && d.map((x) => (x.id === g.id ? updated : x)));
      setEdits((all) => {
        const next = { ...all };
        delete next[g.id];
        return next;
      });
      toast(`${g.name} enregistré`);
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  return (
    <>
      <PageHeader title="Livraison" subtitle="Frais et délais affichés au client pendant la commande." />
      <div className="flex flex-col gap-6">
        <Card title="Règles générales">
          {settings.data ? (
            <ShippingRules initial={(settings.data.shipping ?? {}) as Partial<Shipping>} />
          ) : (
            <Skeleton className="h-40" />
          )}
        </Card>

        <Card title="Par gouvernorat">
          <p className="text-muted mb-4 text-[13px]">
            Laissez « Frais » vide pour appliquer les frais par défaut. Désactivez un gouvernorat que vous ne
            livrez pas.
          </p>
          {!govs.data ? (
            <Skeleton />
          ) : (
            <Table minWidth={640}>
              <thead>
                <tr>
                  <th scope="col" className={th}>
                    Gouvernorat
                  </th>
                  <th scope="col" className={th}>
                    Frais (DT)
                  </th>
                  <th scope="col" className={th}>
                    Délai
                  </th>
                  <th scope="col" className={th}>
                    Livré
                  </th>
                  <th scope="col" className={th}>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {govs.data.map((g) => {
                  const e = edits[g.id] ?? { fee: num(g.shipping_fee), days: g.delivery_days ?? '' };
                  const dirty = Boolean(edits[g.id]);
                  return (
                    <tr key={g.id}>
                      <th scope="row" className={`${td} text-left font-medium`}>
                        {g.name}
                      </th>
                      <td className={td}>
                        <input
                          aria-label={`Frais ${g.name}`}
                          inputMode="decimal"
                          value={e.fee}
                          placeholder="Défaut"
                          onChange={(ev) => setEdits({ ...edits, [g.id]: { ...e, fee: ev.target.value } })}
                          className={`${inputClass} h-10 w-28`}
                        />
                      </td>
                      <td className={td}>
                        <input
                          aria-label={`Délai ${g.name}`}
                          value={e.days}
                          placeholder="Défaut"
                          onChange={(ev) => setEdits({ ...edits, [g.id]: { ...e, days: ev.target.value } })}
                          className={`${inputClass} h-10 w-36`}
                        />
                      </td>
                      <td className={td}>
                        <Toggle
                          label={`Livraison ${g.name}`}
                          hideLabel
                          checked={g.is_active}
                          onChange={(v) => patchGov(g, { is_active: v })}
                        />
                      </td>
                      <td className={td}>
                        {dirty && (
                          <Button
                            size="sm"
                            onClick={() =>
                              patchGov(g, {
                                shipping_fee: toNumber(e.fee),
                                delivery_days: e.days.trim() || null,
                              })
                            }
                          >
                            Enregistrer
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
