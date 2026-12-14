'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Alert, Field, inputClass } from '@/components/ui/field';
import { cn } from '@/lib/utils';

export function ContactForm() {
  const [state, setState] = useState<{
    ok?: boolean;
    msg?: string;
    busy?: boolean;
    errors?: Record<string, string[]>;
  }>({});

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setState({ busy: true });
    try {
      await api('/messages', {
        method: 'POST',
        body: JSON.stringify({
          source: 'contact',
          name: f.get('name'),
          phone: f.get('phone'),
          email: f.get('email'),
          subject: f.get('subject'),
          body: f.get('body'),
          website: f.get('website'),
        }),
      });
      form.reset();
      setState({ ok: true, msg: 'Message envoyé. Nous vous répondons rapidement.' });
    } catch (err) {
      setState({
        ok: false,
        msg: err instanceof ApiError ? err.message : 'Envoi impossible, réessayez',
        errors: err instanceof ApiError ? (err.details as Record<string, string[]>) : undefined,
      });
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom et prénom" name="name" autoComplete="name" />
        <Field
          label="Téléphone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          error={state.errors?.phone?.[0]}
        />
      </div>
      <Field
        label="E-mail"
        name="email"
        type="email"
        optional
        autoComplete="email"
        error={state.errors?.email?.[0]}
      />
      <Field label="Sujet" name="subject">
        <select id="f-subject" name="subject" className={inputClass}>
          <option>Question sur un produit</option>
          <option>Ma commande</option>
          <option>Garantie / retour</option>
          <option>Autre</option>
        </select>
      </Field>
      <Field label="Message" name="body" required error={state.errors?.body?.[0]}>
        <textarea id="f-body" name="body" required rows={5} className={cn(inputClass, 'h-auto py-3')} />
      </Field>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {state.msg && <Alert kind={state.ok ? 'success' : 'error'}>{state.msg}</Alert>}
      <Button type="submit" disabled={state.busy} className="self-start">
        {state.busy ? 'Envoi…' : 'Envoyer le message'}
      </Button>
    </form>
  );
}
