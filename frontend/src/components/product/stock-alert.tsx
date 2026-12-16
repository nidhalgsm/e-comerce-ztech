'use client';

import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Alert, Field } from '@/components/ui/field';
import { T, useT } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/** « Prévenez-moi » : produit épuisé ou en arrivage. */
export function StockAlert({
  productId,
  variantId,
  arriving,
}: {
  productId: string;
  variantId?: string;
  arriving: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [state, setState] = useState<{ ok?: boolean; msg?: string; busy?: boolean }>({});

  if (state.ok)
    return (
      <Alert kind="success">
        <T>{'C’est noté ! Nous vous prévenons dès que le produit est disponible.'}</T>
      </Alert>
    );

  if (!open)
    return (
      <Button variant="dark" size="lg" onClick={() => setOpen(true)}>
        <BellRing className="size-5" />
        {arriving ? t('Prévenez-moi à l’arrivage') : t('Prévenez-moi du retour en stock')}
      </Button>
    );

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ busy: true });
    try {
      await api('/stock-alerts', {
        method: 'POST',
        body: JSON.stringify({
          product_id: productId,
          variant_id: variantId,
          channel,
          contact: f.get('contact'),
          name: f.get('name') || undefined,
          website: f.get('website'),
        }),
      });
      setState({ ok: true });
    } catch (err) {
      setState({ msg: err instanceof ApiError ? err.message : t('Envoi impossible, réessayez') });
    }
  };

  return (
    <form onSubmit={submit} className="border-line flex flex-col gap-4 rounded-[14px] border p-4">
      <p className="text-sm font-semibold">
        <T>{'Prévenez-moi quand il est disponible'}</T>
      </p>
      <div role="radiogroup" aria-label={t('Me prévenir par')} className="flex gap-2">
        {(
          [
            ['whatsapp', 'WhatsApp'],
            ['email', t('E-mail')],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={channel === value}
            onClick={() => setChannel(value)}
            className={cn(
              'h-10 rounded-lg border px-4 text-sm font-semibold',
              channel === value ? 'border-ink bg-ink text-white' : 'border-[#ddd] bg-white',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <Field
        key={channel}
        label={channel === 'whatsapp' ? t('Numéro WhatsApp') : t('E-mail')}
        name="contact"
        type={channel === 'whatsapp' ? 'tel' : 'email'}
        autoComplete={channel === 'whatsapp' ? 'tel' : 'email'}
        placeholder={channel === 'whatsapp' ? '98 123 456' : 'vous@exemple.tn'}
        required
      />
      <Field label={t('Prénom')} name="name" optional autoComplete="given-name" />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {state.msg && <Alert>{state.msg}</Alert>}
      <Button type="submit" disabled={state.busy} className="self-start">
        {state.busy ? t('Envoi…') : t('Me prévenir')}
      </Button>
    </form>
  );
}
