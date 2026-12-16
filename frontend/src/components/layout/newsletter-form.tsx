'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { T, useT } from '@/lib/i18n/client';
import { api, ApiError } from '@/lib/api';

export function NewsletterForm() {
  const t = useT();
  const [contact, setContact] = useState('');
  const [state, setState] = useState<{ ok?: boolean; msg?: string; busy?: boolean }>({});

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setState({ busy: true });
    try {
      await api('/newsletter', {
        method: 'POST',
        body: JSON.stringify({ contact, website: new FormData(e.currentTarget).get('website') }),
      });
      setContact('');
      setState({ ok: true, msg: t('Merci, vous êtes inscrit !') });
    } catch (err) {
      setState({ ok: false, msg: err instanceof ApiError ? err.message : t('Erreur, réessayez') });
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="border-line focus-within:border-ink flex h-[52px] items-center rounded-full border pe-1.5 ps-[18px]">
        <label htmlFor="newsletter" className="sr-only">
          <T>{'E-mail ou WhatsApp'}</T>
        </label>
        <input
          id="newsletter"
          required
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder={t('E-mail ou WhatsApp')}
          className="min-w-0 flex-1 text-sm outline-none"
        />
        <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <button
          type="submit"
          disabled={state.busy}
          aria-label={t('S’inscrire')}
          className="bg-brand-dark grid size-10 place-items-center rounded-full text-white disabled:opacity-60"
        >
          <ArrowRight className="size-[18px]" strokeWidth={2.2} />
        </button>
      </div>
      {state.msg && (
        <p role="status" className={`mt-2 text-[13px] ${state.ok ? 'text-success' : 'text-red-700'}`}>
          {state.msg}
        </p>
      )}
    </form>
  );
}
