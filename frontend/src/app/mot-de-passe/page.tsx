'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { T, useT } from '@/lib/i18n/client';
import { Alert, Field } from '@/components/ui/field';

/** Page du lien « mot de passe oublié » : choisir un nouveau mot de passe. */
export default function NewPasswordPage() {
  const t = useT();
  const router = useRouter();
  const { session, loading } = useAuth();
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const p1 = String(f.get('password'));
    if (p1.length < 8) return setMsg({ kind: 'error', text: t('8 caractères minimum') });
    if (p1 !== f.get('password2'))
      return setMsg({ kind: 'error', text: t('Les deux mots de passe sont différents') });
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: error.message });
    setMsg({ kind: 'success', text: t('Mot de passe changé !') });
    setTimeout(() => router.push('/compte'), 1200);
  };

  return (
    <div className="container-site max-w-md py-14">
      <form onSubmit={submit} className="border-line flex flex-col gap-4 rounded-[14px] border p-8">
        <h1 className="text-[28px] font-bold">
          <T>{'Nouveau mot de passe'}</T>
        </h1>
        {!loading && !session && (
          <Alert>
            <T>{'Lien expiré ou déjà utilisé. Redemandez un lien depuis « Mot de passe oublié ».'}</T>
          </Alert>
        )}
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <Field
          label={t('Nouveau mot de passe')}
          name="password"
          type="password"
          required
          autoComplete="new-password"
        />
        <Field label={t('Confirmer')} name="password2" type="password" required autoComplete="new-password" />
        <Button type="submit" size="lg" disabled={busy || !session}>
          {busy ? t('Enregistrement…') : t('Enregistrer')}
        </Button>
      </form>
    </div>
  );
}
