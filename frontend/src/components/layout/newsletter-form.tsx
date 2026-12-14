'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api, ApiError } from '@/lib/api';

export function NewsletterForm() {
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
      setState({ ok: true, msg: 'Merci, vous êtes inscrit !' });
    } catch (err) {
      setState({ ok: false, msg: err instanceof ApiError ? err.message : 'Erreur, réessayez' });
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="border-line focus-within:border-ink flex h-[52px] items-center rounded-full border pr-1.5 pl-[18px]">
        <label htmlFor="newsletter" className="sr-only">
          E-mail ou WhatsApp
        </label>
        <input
          id="newsletter"
          required
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="E-mail ou WhatsApp"
          className="min-w-0 flex-1 text-sm outline-none"
        />
        <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <button
          type="submit"
          disabled={state.busy}
          aria-label="S’inscrire"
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
