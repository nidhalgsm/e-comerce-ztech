'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useCart } from '@/store/cart';
import { useHydrated } from '@/lib/use-hydrated';
import { cn, formatDT } from '@/lib/utils';
import { useAuth } from '@/components/auth/auth-provider';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert, Field, inputClass } from '@/components/ui/field';
import { useCartCheck } from './use-cart-check';

interface Gov {
  id: number;
  name: string;
}
interface Address {
  first_name: string;
  last_name: string;
  phone: string;
  governorate_id: number;
  city: string;
  address: string;
  postal_code: string | null;
  landmark: string | null;
  is_default: boolean;
}

type Errors = Partial<Record<string, string>>;

function Radio({
  checked,
  onSelect,
  title,
  text,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  text: string;
}) {
  return (
    <label
      className={cn(
        'flex min-h-[72px] cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3.5',
        checked ? 'border-brand border-2 bg-[#fff7f2]' : 'hover:border-ink border-[#d4d4d8]',
      )}
    >
      <input type="radio" checked={checked} onChange={onSelect} className="accent-brand-dark size-5" />
      <span>
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block text-[13px] text-[#555]">{text}</span>
      </span>
    </label>
  );
}

export function CheckoutForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { items, clear } = useCart();
  const { lines } = useCartCheck();
  const { session, token } = useAuth();

  const [govs, setGovs] = useState<Gov[]>([]);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    phone2: '',
    email: '',
    governorate_id: '',
    city: '',
    address: '',
    postal_code: '',
    landmark: '',
    note: '',
    password: '',
  });
  const [mode, setMode] = useState<'domicile' | 'magasin'>('domicile');
  const [shipping, setShipping] = useState<number | null>(null);
  const [promo, setPromo] = useState('');
  const [promoApplied, setPromoApplied] = useState<{ code: string; discount: number } | null>(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [createAccount, setCreateAccount] = useState(false);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm((f) => ({ ...f, [k]: e.target.value }));
      setErrors((er) => (er[k as keyof Errors] ? { ...er, [k]: undefined } : er));
    };

  const subtotal = useMemo(() => items.reduce((s, i) => s + i.price * i.quantity, 0), [items]);
  const unavailable = items.some((i) => lines[i.variantId] && !lines[i.variantId]!.available);

  useEffect(() => {
    api<Gov[]>('/governorates')
      .then(setGovs)
      .catch(() => {});
  }, []);

  // Client connecté : infos du profil et adresse par défaut
  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<{
        first_name: string | null;
        last_name: string | null;
        phone: string | null;
        email: string | null;
      }>('/me', { token }),
      api<Address[]>('/me/addresses', { token }).catch(() => [] as Address[]),
    ])
      .then(([me, addrs]) => {
        const a = addrs.find((x) => x.is_default) ?? addrs[0];
        setForm((f) => ({
          ...f,
          first_name: f.first_name || a?.first_name || me.first_name || '',
          last_name: f.last_name || a?.last_name || me.last_name || '',
          phone: f.phone || a?.phone || me.phone || '',
          email: f.email || me.email || '',
          governorate_id: f.governorate_id || (a ? String(a.governorate_id) : ''),
          city: f.city || a?.city || '',
          address: f.address || a?.address || '',
          postal_code: f.postal_code || a?.postal_code || '',
          landmark: f.landmark || a?.landmark || '',
        }));
      })
      .catch(() => {});
  }, [token]);

  // Frais de livraison
  useEffect(() => {
    if (mode === 'domicile' && !form.governorate_id) return;
    api<{ shipping_fee: number }>('/shipping/quote', {
      method: 'POST',
      body: JSON.stringify({
        delivery_mode: mode,
        governorate_id: form.governorate_id ? Number(form.governorate_id) : null,
        subtotal: Math.max(subtotal - (promoApplied?.discount ?? 0), 0),
      }),
    })
      .then((r) => setShipping(r.shipping_fee))
      .catch(() => setShipping(null));
  }, [mode, form.governorate_id, subtotal, promoApplied]);

  const applyPromo = async () => {
    setPromoMsg('');
    try {
      const r = await api<{ code: string; discount: number }>('/promo/check', {
        method: 'POST',
        body: JSON.stringify({ code: promo, subtotal }),
      });
      setPromoApplied(r);
    } catch (e) {
      setPromoApplied(null);
      setPromoMsg(e instanceof ApiError ? e.message : 'Code invalide');
    }
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    const errs: Errors = {};
    if (!form.first_name.trim()) errs.first_name = 'Prénom obligatoire';
    if (!form.last_name.trim()) errs.last_name = 'Nom obligatoire';
    if (!/^(\+?216)?\s*[2-9](\s*\d){7}$/.test(form.phone.trim())) errs.phone = '8 chiffres, ex. 22 123 456';
    if (mode === 'domicile') {
      if (!form.governorate_id) errs.governorate_id = 'Choisissez un gouvernorat';
      if (!form.city.trim()) errs.city = 'Ville obligatoire';
      if (!form.address.trim()) errs.address = 'Adresse obligatoire';
    }
    if (createAccount && !session) {
      if (!form.email.trim()) errs.email = 'E-mail obligatoire pour créer un compte';
      if (form.password.length < 8) errs.password = '8 caractères minimum';
    }
    if (!terms) errs.terms = 'Veuillez accepter les conditions générales de vente';
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus();
      return;
    }

    setBusy(true);
    try {
      const res = await api<{ number: string; total: number }>('/orders', {
        method: 'POST',
        token,
        body: JSON.stringify({
          first_name: form.first_name,
          last_name: form.last_name,
          phone: form.phone,
          phone2: form.phone2 || undefined,
          email: form.email || undefined,
          delivery_mode: mode,
          governorate_id: mode === 'domicile' ? Number(form.governorate_id) : undefined,
          city: mode === 'domicile' ? form.city : undefined,
          address: mode === 'domicile' ? form.address : undefined,
          postal_code: form.postal_code || undefined,
          landmark: form.landmark || undefined,
          note: form.note || undefined,
          promo_code: promoApplied?.code,
          accept_terms: true,
          items: items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
          website: new FormData(e.currentTarget).get('website'),
        }),
      });

      let account = '';
      if (createAccount && !session) {
        const { error: signErr, data } = await supabase().auth.signUp({
          email: form.email.trim(),
          password: form.password,
          options: {
            data: { first_name: form.first_name, last_name: form.last_name, phone: form.phone },
            emailRedirectTo: `${window.location.origin}/compte`,
          },
        });
        account = signErr ? 'erreur' : data.session ? 'ok' : 'confirmer';
      }
      clear();
      router.push(
        `/commande/confirmation/${res.number}?total=${res.total}${account ? `&compte=${account}` : ''}`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.details && typeof err.details === 'object') {
        const d = err.details as Record<string, string[]>;
        setErrors(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v[0] ?? 'Invalide'])));
      }
      setError(err instanceof ApiError ? err.message : 'La commande n’a pas pu être envoyée. Réessayez.');
      setBusy(false);
    }
  };

  if (!hydrated) return <div className="bg-surface h-96 animate-pulse rounded-2xl" />;
  if (!items.length) {
    return (
      <div className="border-line flex flex-col items-center gap-3.5 rounded-[14px] border px-6 py-16 text-center">
        <h2 className="text-2xl font-semibold">Votre panier est vide</h2>
        <Link href="/" className={buttonVariants()}>
          Retour à la boutique
        </Link>
      </div>
    );
  }

  const discount = promoApplied?.discount ?? 0;
  const total = Math.max(subtotal - discount, 0) + (shipping ?? 0);
  const card = 'flex flex-col gap-[18px] rounded-[14px] border border-line bg-white p-5 sm:p-7';

  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap items-start gap-8">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
        {!session && (
          <div className="bg-surface flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-5 py-4 text-sm">
            <span>
              <strong>Pas besoin de compte</strong> pour commander. Déjà client ? Connectez-vous pour remplir
              vos infos plus vite.
            </span>
            <Link
              href="/connexion?retour=/commande"
              className="text-brand-dark flex min-h-11 items-center font-semibold"
            >
              Se connecter (facultatif)
            </Link>
          </div>
        )}

        <section className={card}>
          <h2 className="text-[22px] font-semibold">1. Vos coordonnées</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Prénom"
              name="first_name"
              required
              value={form.first_name}
              onChange={set('first_name')}
              error={errors.first_name}
              autoComplete="given-name"
            />
            <Field
              label="Nom"
              name="last_name"
              required
              value={form.last_name}
              onChange={set('last_name')}
              error={errors.last_name}
              autoComplete="family-name"
            />
            <Field
              label="Téléphone"
              name="phone"
              type="tel"
              required
              placeholder="22 123 456"
              value={form.phone}
              onChange={set('phone')}
              error={errors.phone}
              autoComplete="tel"
            />
            <Field
              label="Autre téléphone"
              name="phone2"
              type="tel"
              optional
              value={form.phone2}
              onChange={set('phone2')}
              error={errors.phone2}
            />
          </div>
          <Field
            label="E-mail"
            name="email"
            type="email"
            optional={!createAccount}
            required={createAccount}
            placeholder="pour recevoir la confirmation"
            value={form.email}
            onChange={set('email')}
            error={errors.email}
            autoComplete="email"
          />
        </section>

        <section className={card}>
          <h2 className="text-[22px] font-semibold">2. Livraison</h2>
          <div role="radiogroup" aria-label="Mode de livraison" className="grid gap-3 sm:grid-cols-2">
            <Radio
              checked={mode === 'domicile'}
              onSelect={() => setMode('domicile')}
              title="Livraison à domicile"
              text="Dans les 24 gouvernorats"
            />
            <Radio
              checked={mode === 'magasin'}
              onSelect={() => setMode('magasin')}
              title="Retrait en magasin"
              text="Gratuit"
            />
          </div>
          {mode === 'domicile' && (
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Gouvernorat" name="governorate_id" required error={errors.governorate_id}>
                  <select
                    id="f-governorate_id"
                    value={form.governorate_id}
                    onChange={set('governorate_id')}
                    aria-invalid={Boolean(errors.governorate_id)}
                    className={inputClass}
                  >
                    <option value="">Choisir…</option>
                    {govs.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Ville / délégation"
                  name="city"
                  required
                  placeholder="Ex. La Marsa"
                  value={form.city}
                  onChange={set('city')}
                  error={errors.city}
                  autoComplete="address-level2"
                />
              </div>
              <Field
                label="Adresse"
                name="address"
                required
                placeholder="Rue, numéro, immeuble, étage…"
                value={form.address}
                onChange={set('address')}
                error={errors.address}
                autoComplete="street-address"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Code postal"
                  name="postal_code"
                  optional
                  inputMode="numeric"
                  placeholder="Ex. 2070"
                  value={form.postal_code}
                  onChange={set('postal_code')}
                  error={errors.postal_code}
                  autoComplete="postal-code"
                />
                <Field
                  label="Point de repère"
                  name="landmark"
                  optional
                  placeholder="Ex. à côté de la pharmacie"
                  value={form.landmark}
                  onChange={set('landmark')}
                />
              </div>
            </div>
          )}
          <Field label="Note pour la commande" name="note" optional>
            <textarea
              id="f-note"
              rows={3}
              value={form.note}
              onChange={set('note')}
              placeholder="Ex. appeler avant de passer"
              className={cn(inputClass, 'h-auto py-3')}
            />
          </Field>
        </section>

        <section className={card}>
          <h2 className="text-[22px] font-semibold">3. Paiement</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Radio
              checked
              onSelect={() => {}}
              title="Paiement à la livraison"
              text="En espèces à la réception"
            />
            <div className="text-muted flex min-h-[72px] items-center gap-3 rounded-2xl border border-dashed border-[#d4d4d8] px-4">
              <span>
                <span className="block text-[15px] font-semibold">Carte bancaire</span>
                <span className="block text-[13px]">Bientôt disponible</span>
              </span>
            </div>
          </div>
        </section>

        {!session && (
          <section className={card}>
            <label className="flex cursor-pointer items-start gap-3 text-[15px]">
              <input
                type="checkbox"
                checked={createAccount}
                onChange={(e) => setCreateAccount(e.target.checked)}
                className="accent-brand-dark mt-0.5 size-5"
              />
              <span>
                <strong>Créer un compte avec ces informations</strong>{' '}
                <span className="text-muted">(facultatif)</span>
                <span className="block text-[13px] text-[#555]">
                  Pour suivre vos commandes et commander plus vite la prochaine fois.
                </span>
              </span>
            </label>
            {createAccount && (
              <Field
                className="max-w-sm"
                label="Mot de passe"
                name="password"
                type="password"
                required
                placeholder="8 caractères minimum"
                value={form.password}
                onChange={set('password')}
                error={errors.password}
                autoComplete="new-password"
              />
            )}
          </section>
        )}
      </div>

      <aside className="border-line flex flex-[1_1_340px] flex-col gap-4 rounded-[14px] border bg-[#fafafa] p-7 lg:sticky lg:top-6">
        <h2 className="text-[22px] font-semibold">Votre commande</h2>
        <ul className="flex flex-col gap-3">
          {items.map((i) => (
            <li key={i.variantId} className="flex justify-between gap-3 text-sm">
              <span>
                <span className="font-semibold">{i.name}</span>
                <span className="text-muted block">
                  {[i.variantLabel, `× ${i.quantity}`].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="font-semibold whitespace-nowrap">{formatDT(i.price * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <label htmlFor="promo" className="sr-only">
            Code promo
          </label>
          <input
            id="promo"
            value={promo}
            onChange={(e) => setPromo(e.target.value.toUpperCase())}
            placeholder="Code promo"
            className={cn(inputClass, 'h-11')}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={applyPromo}
            disabled={promo.trim().length < 2}
            className="h-11"
          >
            Appliquer
          </Button>
        </div>
        {promoMsg && <p className="text-[13px] text-red-700">{promoMsg}</p>}
        <div className="bg-line h-px" />
        <div className="flex justify-between text-[15px] text-[#555]">
          <span>Sous-total</span>
          <span>{formatDT(subtotal)}</span>
        </div>
        {promoApplied && (
          <div className="text-success flex justify-between text-[15px]">
            <span>Remise {promoApplied.code}</span>
            <span>− {formatDT(discount)}</span>
          </div>
        )}
        <div className="flex justify-between text-[15px] text-[#555]">
          <span>Livraison</span>
          <span>
            {shipping === null
              ? mode === 'domicile'
                ? 'choisissez le gouvernorat'
                : '—'
              : shipping === 0
                ? 'Gratuite'
                : formatDT(shipping)}
          </span>
        </div>
        <div className="font-display flex justify-between text-xl font-bold">
          <span>Total</span>
          <span>{formatDT(total)}</span>
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-[#555]">
          <input
            id="f-terms"
            type="checkbox"
            checked={terms}
            onChange={(e) => {
              setTerms(e.target.checked);
              setErrors((er) => ({ ...er, terms: undefined }));
            }}
            className="accent-brand-dark mt-0.5 size-[18px]"
          />
          <span>
            J’accepte les{' '}
            <Link href="/infos/cgv" target="_blank" className="text-brand-dark underline">
              conditions générales de vente
            </Link>
          </span>
        </label>
        {errors.terms && <p className="text-[13px] text-red-700">{errors.terms}</p>}
        {error && <Alert>{error}</Alert>}
        {unavailable && <Alert>Un article n’est plus disponible : retournez au panier.</Alert>}
        <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        <Button type="submit" size="lg" disabled={busy || unavailable}>
          {busy ? 'Envoi en cours…' : 'Confirmer la commande'}
        </Button>
        <p className="text-muted text-center text-xs">Nous vous appelons pour confirmer avant l’envoi.</p>
      </aside>
    </form>
  );
}
