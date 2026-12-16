'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { Button, buttonVariants } from '@/components/ui/button';
import { T, useT } from '@/lib/i18n/client';
import { Alert, Field } from '@/components/ui/field';

type Tab = 'login' | 'signup' | 'forgot';

const authError = (msg: string): string =>
  /invalid login/i.test(msg)
    ? 'E-mail ou mot de passe incorrect'
    : /already registered|already exists/i.test(msg)
      ? 'Un compte existe déjà avec cet e-mail : connectez-vous'
      : /email not confirmed/i.test(msg)
        ? 'Confirmez d’abord votre e-mail (lien reçu par e-mail)'
        : /password/i.test(msg)
          ? 'Mot de passe trop faible : 8 caractères minimum'
          : msg;

export function LoginView() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const back = params.get('retour')?.startsWith('/') ? params.get('retour')! : '/compte';
  const [tab, setTab] = useState<Tab>(params.get('onglet') === 'inscription' ? 'signup' : 'login');
  const [msg, setMsg] = useState<{ kind: 'error' | 'success' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ kind: 'error', text: t(authError(e instanceof Error ? e.message : t('Erreur, réessayez'))) });
    } finally {
      setBusy(false);
    }
  };

  const login = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      const { error } = await supabase().auth.signInWithPassword({
        email: String(f.get('email')).trim(),
        password: String(f.get('password')),
      });
      if (error) throw error;
      router.push(back);
    });
  };

  const signup = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      const { data, error } = await supabase().auth.signUp({
        email: String(f.get('email')).trim(),
        password: String(f.get('password')),
        options: {
          data: {
            first_name: f.get('first_name'),
            last_name: f.get('last_name'),
            phone: f.get('phone'),
            newsletter: f.get('newsletter') === 'on',
          },
          emailRedirectTo: `${window.location.origin}/compte`,
        },
      });
      if (error) throw error;
      if (data.session) router.push(back);
      else
        setMsg({
          kind: 'success',
          text: t('Compte créé ! Ouvrez l’e-mail reçu pour l’activer, puis connectez-vous.'),
        });
    });
  };

  const forgot = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      const { error } = await supabase().auth.resetPasswordForEmail(String(f.get('email')).trim(), {
        redirectTo: `${window.location.origin}/mot-de-passe`,
      });
      if (error) throw error;
      setMsg({
        kind: 'success',
        text: t(
          'Si un compte existe avec cet e-mail, un lien pour changer le mot de passe vient d’être envoyé.',
        ),
      });
    });
  };

  const tabBtn = (t: Tab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === t}
      onClick={() => {
        setTab(t);
        setMsg(null);
      }}
      className={cn(
        'h-11 rounded-[10px] text-[15px]',
        tab === t ? 'bg-white font-semibold shadow-sm' : 'font-medium text-[#555]',
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-wrap items-stretch gap-8">
      <section className="border-line flex flex-[1_1_420px] flex-col gap-6 rounded-[14px] border p-6 sm:p-9">
        {tab !== 'forgot' && (
          <div
            role="tablist"
            aria-label={t('Compte')}
            className="grid grid-cols-2 rounded-[14px] bg-[#f4f4f5] p-1"
          >
            {tabBtn('login', t('Se connecter'))}
            {tabBtn('signup', t('Créer un compte'))}
          </div>
        )}
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

        {tab === 'login' && (
          <form onSubmit={login} className="flex flex-col gap-4">
            <h1 className="text-[30px] font-bold">
              <T>{'Bon retour !'}</T>
            </h1>
            <Field label={t('E-mail')} name="email" type="email" required autoComplete="email" />
            <Field
              label={t('Mot de passe')}
              name="password"
              type="password"
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setTab('forgot')}
              className="text-brand-dark flex min-h-11 items-center self-end text-sm font-semibold"
            >
              <T>{'Mot de passe oublié ?'}</T>
            </button>
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? t('Connexion…') : t('Se connecter')}
            </Button>
          </form>
        )}

        {tab === 'signup' && (
          <form onSubmit={signup} className="flex flex-col gap-4">
            <h1 className="text-[30px] font-bold">
              <T>{'Créer mon compte'}</T>
            </h1>
            <div className="grid grid-cols-2 gap-3.5">
              <Field label={t('Prénom')} name="first_name" required autoComplete="given-name" />
              <Field label={t('Nom')} name="last_name" required autoComplete="family-name" />
            </div>
            <Field
              label={t('Téléphone')}
              name="phone"
              type="tel"
              required
              placeholder="22 123 456"
              autoComplete="tel"
            />
            <Field label={t('E-mail')} name="email" type="email" required autoComplete="email" />
            <Field
              label={t('Mot de passe')}
              name="password"
              type="password"
              required
              minLength={8}
              placeholder={t('8 caractères minimum')}
              autoComplete="new-password"
            />
            <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-[#555]">
              <input type="checkbox" name="newsletter" className="accent-brand-dark mt-0.5 size-[18px]" />
              <T>{'Recevoir les promos par WhatsApp ou e-mail'}</T>
            </label>
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? t('Création…') : t('Créer mon compte')}
            </Button>
          </form>
        )}

        {tab === 'forgot' && (
          <form onSubmit={forgot} className="flex flex-col gap-4">
            <h1 className="text-[30px] font-bold">
              <T>{'Mot de passe oublié'}</T>
            </h1>
            <p className="text-sm text-[#555]">
              <T>
                {'Entrez votre e-mail : nous vous envoyons un lien pour choisir un nouveau mot de passe.'}
              </T>
            </p>
            <Field label={t('E-mail')} name="email" type="email" required autoComplete="email" />
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? t('Envoi…') : t('Recevoir le lien')}
            </Button>
            <button
              type="button"
              onClick={() => setTab('login')}
              className="text-brand-dark flex min-h-11 items-center self-start text-sm font-semibold"
            >
              <T>{'← Retour à la connexion'}</T>
            </button>
          </form>
        )}
      </section>

      <aside className="bg-ink flex flex-[1_1_360px] flex-col gap-5 rounded-[14px] p-8 text-white sm:p-10">
        <span className="text-[13px] font-semibold text-[#fdba8c]">
          <T>{'Compte Z.TECH — facultatif'}</T>
        </span>
        <h2 className="text-[28px] leading-tight font-semibold">
          <T>{'Un compte, c’est pratique. Mais jamais obligatoire.'}</T>
        </h2>
        <ul className="flex flex-col gap-3 text-[15px] text-[#e4e4e7]">
          <li>
            <T>{'✓ Suivre toutes vos commandes'}</T>
          </li>
          <li>
            <T>{'✓ Adresses enregistrées : commande en 1 minute'}</T>
          </li>
          <li>
            <T>{'✓ Favoris sur tous vos appareils'}</T>
          </li>
          <li>
            <T>{'✓ Offres réservées aux membres'}</T>
          </li>
        </ul>
        <div className="mt-auto flex flex-col gap-3 border-t border-[#4a4a4a] pt-5">
          <span className="text-sm text-[#d4d4d8]">
            <T>{'Vous voulez juste commander ?'}</T>
          </span>
          <Link href="/panier" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            <T>{'Commander sans compte →'}</T>
          </Link>
        </div>
      </aside>
    </div>
  );
}
