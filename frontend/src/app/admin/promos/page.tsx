'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { cn, formatDT } from '@/lib/utils';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import {
  Badge,
  Drawer,
  Empty,
  Label,
  PageHeader,
  Skeleton,
  Table,
  TextInput,
  Toggle,
  fromLocalInput,
  inputClass,
  shortDate,
  td,
  th,
  toLocalInput,
  toNumber,
} from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface Promo {
  id: string;
  code: string;
  type: 'pourcentage' | 'montant';
  value: number;
  min_order: number;
  starts_at: string | null;
  ends_at: string | null;
  max_uses: number | null;
  used_count: number;
  is_active: boolean;
}
interface Form {
  id?: string;
  code: string;
  type: Promo['type'];
  value: string;
  min_order: string;
  starts: string;
  ends: string;
  max_uses: string;
  is_active: boolean;
}

function state(p: Promo) {
  const now = Date.now();
  if (!p.is_active) return { label: 'Désactivé', cls: 'bg-surface text-muted' };
  if (p.ends_at && Date.parse(p.ends_at) < now) return { label: 'Expiré', cls: 'bg-surface text-muted' };
  if (p.max_uses && p.used_count >= p.max_uses) return { label: 'Épuisé', cls: 'bg-surface text-muted' };
  if (p.starts_at && Date.parse(p.starts_at) > now)
    return { label: 'Programmé', cls: 'bg-[#eef2ff] text-[#3730a3]' };
  return { label: 'Actif', cls: 'bg-[#ecfdf3] text-success' };
}

export default function PromosPage() {
  const { call, toast } = useAdmin();
  const { data, error, reload } = useAdminData<Promo[]>('/promo-codes');
  const [form, setForm] = useState<Form | null>(null);
  const [formError, setFormError] = useState('');
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => f && { ...f, [k]: v });

  const save = async () => {
    if (!form) return;
    const value = toNumber(form.value);
    if (!value || value <= 0) return setFormError('Indiquez la valeur de la remise');
    const { id } = form;
    try {
      await call(id ? `/promo-codes/${id}` : '/promo-codes', {
        method: id ? 'PATCH' : 'POST',
        body: {
          code: form.code.trim(),
          type: form.type,
          value,
          min_order: toNumber(form.min_order) ?? 0,
          starts_at: fromLocalInput(form.starts),
          ends_at: fromLocalInput(form.ends),
          max_uses: toNumber(form.max_uses),
          is_active: form.is_active,
        },
      });
      toast('Code promo enregistré');
      setForm(null);
      reload();
    } catch (e) {
      setFormError(errorText(e));
    }
  };
  const remove = async () => {
    if (!form?.id || !window.confirm(`Supprimer le code ${form.code} ?`)) return;
    try {
      await call(`/promo-codes/${form.id}`, { method: 'DELETE' });
      setForm(null);
      reload();
    } catch (e) {
      setFormError(errorText(e));
    }
  };
  const edit = (p: Promo) => {
    setFormError('');
    setForm({
      id: p.id,
      code: p.code,
      type: p.type,
      value: String(p.value).replace('.', ','),
      min_order: p.min_order ? String(p.min_order).replace('.', ',') : '',
      starts: toLocalInput(p.starts_at),
      ends: toLocalInput(p.ends_at),
      max_uses: p.max_uses ? String(p.max_uses) : '',
      is_active: p.is_active,
    });
  };

  return (
    <>
      <PageHeader title="Codes promo" subtitle="Le client saisit le code au moment de commander.">
        <Button
          size="sm"
          onClick={() => {
            setFormError('');
            setForm({
              code: '',
              type: 'pourcentage',
              value: '',
              min_order: '',
              starts: '',
              ends: '',
              max_uses: '',
              is_active: true,
            });
          }}
        >
          <Plus className="size-4" /> Nouveau code
        </Button>
      </PageHeader>
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton />
      ) : data.length === 0 ? (
        <Empty>Aucun code promo.</Empty>
      ) : (
        <Table minWidth={760}>
          <thead>
            <tr>
              <th scope="col" className={th}>
                Code
              </th>
              <th scope="col" className={th}>
                Remise
              </th>
              <th scope="col" className={th}>
                Minimum
              </th>
              <th scope="col" className={th}>
                Période
              </th>
              <th scope="col" className={th}>
                Utilisations
              </th>
              <th scope="col" className={th}>
                État
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => {
              const s = state(p);
              return (
                <tr key={p.id} className="hover:bg-[#fafafa]">
                  <td className={td}>
                    <button
                      type="button"
                      onClick={() => edit(p)}
                      className="text-brand-dark font-mono font-bold"
                    >
                      {p.code}
                    </button>
                  </td>
                  <td className={`${td} font-semibold`}>
                    {p.type === 'pourcentage' ? `${Number(p.value)} %` : formatDT(p.value)}
                  </td>
                  <td className={td}>{Number(p.min_order) > 0 ? formatDT(p.min_order) : '—'}</td>
                  <td className={`${td} text-muted text-[13px]`}>
                    {p.starts_at || p.ends_at ? (
                      <>
                        {p.starts_at ? `du ${shortDate(p.starts_at)}` : 'dès maintenant'}
                        <br />
                        {p.ends_at ? `au ${shortDate(p.ends_at)}` : 'sans fin'}
                      </>
                    ) : (
                      'Toujours'
                    )}
                  </td>
                  <td className={td}>
                    {p.used_count}
                    {p.max_uses ? ` / ${p.max_uses}` : ''}
                  </td>
                  <td className={td}>
                    <Badge className={s.cls}>{s.label}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <Drawer
        open={Boolean(form)}
        title={form?.id ? `Code ${form.code}` : 'Nouveau code promo'}
        onClose={() => setForm(null)}
        footer={
          <>
            {form?.id && (
              <Button variant="ghost" className="mr-auto text-red-700" onClick={remove}>
                Supprimer
              </Button>
            )}
            <Button variant="outline" onClick={() => setForm(null)}>
              Annuler
            </Button>
            <Button onClick={save}>Enregistrer</Button>
          </>
        }
      >
        {form && (
          <div className="flex flex-col gap-4">
            {formError && <Alert>{formError}</Alert>}
            <TextInput
              id="pr-code"
              label="Code"
              required
              hint="Lettres, chiffres, - et _ (ex. RAMADAN10)"
              value={form.code}
              onChange={(e) => set('code', e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              className="font-mono"
            />
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type de remise">
              {(
                [
                  ['pourcentage', 'Pourcentage (%)'],
                  ['montant', 'Montant (DT)'],
                ] as const
              ).map(([v, l]) => (
                <label
                  key={v}
                  className={cn(
                    'flex min-h-12 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold',
                    form.type === v ? 'border-ink bg-ink text-white' : 'border-line',
                  )}
                >
                  <input
                    type="radio"
                    name="ptype"
                    className="sr-only"
                    checked={form.type === v}
                    onChange={() => set('type', v)}
                  />
                  {l}
                </label>
              ))}
            </div>
            <TextInput
              id="pr-value"
              label={form.type === 'pourcentage' ? 'Remise (%)' : 'Remise (DT)'}
              required
              inputMode="decimal"
              value={form.value}
              onChange={(e) => set('value', e.target.value)}
            />
            <TextInput
              id="pr-min"
              label="Commande minimum (DT)"
              hint="Facultatif"
              inputMode="decimal"
              value={form.min_order}
              onChange={(e) => set('min_order', e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pr-start" hint="Facultatif">
                  Valable à partir du
                </Label>
                <input
                  id="pr-start"
                  type="datetime-local"
                  value={form.starts}
                  onChange={(e) => set('starts', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pr-end" hint="Facultatif">
                  Jusqu’au
                </Label>
                <input
                  id="pr-end"
                  type="datetime-local"
                  value={form.ends}
                  onChange={(e) => set('ends', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <TextInput
              id="pr-max"
              label="Nombre d’utilisations maximum"
              hint="Facultatif · vide = illimité"
              inputMode="numeric"
              value={form.max_uses}
              onChange={(e) => set('max_uses', e.target.value.replace(/\D/g, ''))}
            />
            <Toggle label="Code actif" checked={form.is_active} onChange={(v) => set('is_active', v)} />
          </div>
        )}
      </Drawer>
    </>
  );
}
