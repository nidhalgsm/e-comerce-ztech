'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Heart, LogOut, MapPin, Package, User } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { cn, formatDT } from '@/lib/utils';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Alert, Field, inputClass } from '@/components/ui/field';
import { T, useT } from '@/lib/i18n/client';
import { STATUS } from './status';

interface Profile {
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  newsletter: boolean;
  role: string;
}
interface Order {
  number: string;
  created_at: string;
  status: string;
  total: number;
  articles: number;
}
interface Address {
  id: string;
  label: string;
  first_name: string;
  last_name: string;
  phone: string;
  governorate_id: number;
  governorate?: { name: string };
  city: string;
  address: string;
  postal_code: string | null;
  landmark: string | null;
  is_default: boolean;
}

const TABS = [
  { key: 'commandes', label: 'Mes commandes', icon: Package },
  { key: 'adresses', label: 'Mes adresses', icon: MapPin },
  { key: 'infos', label: 'Mes informations', icon: User },
] as const;

function Orders({ token }: { token: string }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  useEffect(() => {
    api<Order[]>('/me/orders', { token })
      .then(setOrders)
      .catch(() => setOrders([]));
  }, [token]);
  if (!orders) return <div className="bg-surface h-40 animate-pulse rounded-xl" />;
  if (!orders.length)
    return (
      <p className="text-[#555]">
        <T>{'Aucune commande avec ce compte pour l’instant.'}</T>{' '}
        <Link href="/" className="text-brand-dark font-semibold">
          <T>{'Découvrir la boutique'}</T>
        </Link>
      </p>
    );
  return (
    <div className="border-line overflow-x-auto rounded-[14px] border">
      <table className="w-full min-w-[560px] text-[15px]">
        <thead className="bg-[#fafafa] text-start text-[13px] text-[#555]">
          <tr>
            <th scope="col" className="p-4 font-semibold">
              <T>{'N° commande'}</T>
            </th>
            <th scope="col" className="p-4 font-semibold">
              <T>{'Date'}</T>
            </th>
            <th scope="col" className="p-4 font-semibold">
              <T>{'Articles'}</T>
            </th>
            <th scope="col" className="p-4 font-semibold">
              <T>{'Total'}</T>
            </th>
            <th scope="col" className="p-4 font-semibold">
              <T>{'Statut'}</T>
            </th>
            <th scope="col" className="p-4">
              <span className="sr-only">
                <T>{'Détail'}</T>
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.number} className="border-line border-t">
              <th scope="row" className="p-4 text-start font-semibold">
                {o.number}
              </th>
              <td className="p-4">{new Date(o.created_at).toLocaleDateString('fr-TN')}</td>
              <td className="p-4">{o.articles}</td>
              <td className="p-4 font-semibold">{formatDT(o.total)}</td>
              <td className="p-4">
                <span
                  className={cn(
                    'inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold',
                    STATUS[o.status]?.cls,
                  )}
                >
                  {STATUS[o.status]?.label ?? o.status}
                </span>
              </td>
              <td className="p-4">
                <Link href={`/compte/commandes/${o.number}`} className="text-brand-dark font-semibold">
                  <T>{'Détail'}</T>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Addresses({ token }: { token: string }) {
  const t = useT();
  const [list, setList] = useState<Address[] | null>(null);
  const [govs, setGovs] = useState<{ id: number; name: string }[]>([]);
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(
    () =>
      api<Address[]>('/me/addresses', { token })
        .then(setList)
        .catch(() => setList([])),
    [token],
  );
  useEffect(() => {
    load();
    api<{ id: number; name: string }[]>('/governorates')
      .then(setGovs)
      .catch(() => {});
  }, [load]);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body = { ...f, governorate_id: Number(f.governorate_id), is_default: f.is_default === 'on' };
    try {
      if (editing === 'new')
        await api('/me/addresses', { method: 'POST', token, body: JSON.stringify(body) });
      else if (editing)
        await api(`/me/addresses/${editing.id}`, { method: 'PATCH', token, body: JSON.stringify(body) });
      setEditing(null);
      setError('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Enregistrement impossible'));
    }
  };
  const del = async (id: string) => {
    await api(`/me/addresses/${id}`, { method: 'DELETE', token }).catch(() => {});
    load();
  };
  const makeDefault = async (id: string) => {
    await api(`/me/addresses/${id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ is_default: true }),
    }).catch(() => {});
    load();
  };

  if (!list) return <div className="bg-surface h-40 animate-pulse rounded-xl" />;
  const a = editing && editing !== 'new' ? editing : null;
  return (
    <div className="flex flex-col gap-5">
      {!editing && (
        <Button variant="outline" className="self-start" onClick={() => setEditing('new')}>
          <T>{'+ Ajouter une adresse'}</T>
        </Button>
      )}
      {editing && (
        <form onSubmit={save} className="border-line flex flex-col gap-4 rounded-[14px] border p-5">
          <h3 className="text-lg font-semibold">{a ? t('Modifier l’adresse') : t('Nouvelle adresse')}</h3>
          {error && <Alert>{error}</Alert>}
          <Field label={t('Nom de l’adresse')} name="label" defaultValue={a?.label ?? t('Maison')} required />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Prénom')} name="first_name" defaultValue={a?.first_name} required />
            <Field label={t('Nom')} name="last_name" defaultValue={a?.last_name} required />
            <Field label={t('Téléphone')} name="phone" type="tel" defaultValue={a?.phone} required />
            <Field label={t('Gouvernorat')} name="governorate_id" required>
              <select
                id="f-governorate_id"
                name="governorate_id"
                defaultValue={a?.governorate_id ?? ''}
                required
                className={inputClass}
              >
                <option value="">
                  <T>{'Choisir…'}</T>
                </option>
                {govs.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('Ville / délégation')} name="city" defaultValue={a?.city} required />
            <Field label={t('Code postal')} name="postal_code" optional defaultValue={a?.postal_code ?? ''} />
          </div>
          <Field label={t('Adresse')} name="address" defaultValue={a?.address} required />
          <Field label={t('Point de repère')} name="landmark" optional defaultValue={a?.landmark ?? ''} />
          <label className="flex items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              name="is_default"
              defaultChecked={a?.is_default}
              className="accent-brand-dark size-[18px]"
            />
            <T>{'Adresse par défaut'}</T>
          </label>
          <div className="flex gap-3">
            <Button type="submit">
              <T>{'Enregistrer'}</T>
            </Button>
            <Button variant="outline" onClick={() => setEditing(null)}>
              <T>{'Annuler'}</T>
            </Button>
          </div>
        </form>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {list.map((x) => (
          <div
            key={x.id}
            className={cn(
              'flex flex-col gap-1.5 rounded-[14px] p-5 text-sm leading-relaxed',
              x.is_default ? 'border-brand border-2' : 'border-line border',
            )}
          >
            {x.is_default && (
              <span className="bg-brand-soft text-brand-darker self-start rounded-full px-2.5 py-1 text-xs font-semibold">
                <T>{'Par défaut'}</T>
              </span>
            )}
            <strong className="text-base">{x.label}</strong>
            <span>
              {x.first_name} {x.last_name} · {x.phone}
            </span>
            <span>{x.address}</span>
            <span>
              {x.city}, {x.governorate?.name} {x.postal_code}
            </span>
            <div className="flex flex-wrap gap-4 pt-1.5">
              <button
                type="button"
                onClick={() => setEditing(x)}
                className="text-brand-dark min-h-9 font-semibold"
              >
                <T>{'Modifier'}</T>
              </button>
              {!x.is_default && (
                <button type="button" onClick={() => makeDefault(x.id)} className="min-h-9 text-[#555]">
                  <T>{'Définir par défaut'}</T>
                </button>
              )}
              <button type="button" onClick={() => del(x.id)} className="min-h-9 text-[#555]">
                <T>{'Supprimer'}</T>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Infos({
  token,
  profile,
  onSaved,
}: {
  token: string;
  profile: Profile;
  onSaved: (p: Profile) => void;
}) {
  const t = useT();
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const p = await api<Profile>('/me', {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          first_name: f.get('first_name'),
          last_name: f.get('last_name'),
          phone: f.get('phone') || undefined,
          newsletter: f.get('newsletter') === 'on',
        }),
      });
      onSaved(p);
      setMsg({ kind: 'success', text: t('Informations enregistrées') });
    } catch (err) {
      setMsg({ kind: 'error', text: err instanceof ApiError ? err.message : t('Enregistrement impossible') });
    }
  };
  return (
    <form onSubmit={save} className="flex max-w-xl flex-col gap-4">
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Prénom')} name="first_name" defaultValue={profile.first_name ?? ''} required />
        <Field label={t('Nom')} name="last_name" defaultValue={profile.last_name ?? ''} required />
      </div>
      <Field label={t('Téléphone')} name="phone" type="tel" defaultValue={profile.phone ?? ''} />
      <Field label={t('E-mail')} name="email" type="email" defaultValue={profile.email ?? ''} disabled />
      <label className="flex items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          name="newsletter"
          defaultChecked={profile.newsletter}
          className="accent-brand-dark size-[18px]"
        />
        <T>{'Recevoir les promos par WhatsApp ou e-mail'}</T>
      </label>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">
          <T>{'Enregistrer'}</T>
        </Button>
        <Link
          href="/mot-de-passe"
          className="text-brand-dark flex min-h-12 items-center px-2 text-sm font-semibold"
        >
          <T>{'Changer le mot de passe'}</T>
        </Link>
      </div>
    </form>
  );
}

export function AccountView() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { session, loading, token, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const tab = (TABS.find((t) => t.key === params.get('onglet'))?.key ??
    'commandes') as (typeof TABS)[number]['key'];

  useEffect(() => {
    if (!loading && !session) router.replace(`/connexion?retour=${encodeURIComponent(pathname)}`);
  }, [loading, session, router, pathname]);
  useEffect(() => {
    if (token)
      api<Profile>('/me', { token })
        .then(setProfile)
        .catch(() => {});
  }, [token]);

  if (!token || !profile) return <div className="bg-surface h-72 animate-pulse rounded-2xl" />;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[36px] font-bold tracking-tight">
        <T>{'Bonjour'}</T> {profile.first_name ?? ''}
      </h1>
      <div className="flex flex-wrap items-start gap-8">
        <nav
          aria-label={t('Mon compte')}
          className="border-line flex w-full flex-col gap-1 rounded-[14px] border p-3 sm:w-[260px]"
        >
          {TABS.map(({ key, label, icon: Icon }) => (
            <Link
              key={key}
              href={`/compte?onglet=${key}`}
              aria-current={tab === key ? 'page' : undefined}
              className={cn(
                'flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px]',
                tab === key ? 'bg-brand-soft text-brand-darker font-semibold' : 'hover:bg-surface',
              )}
            >
              <Icon className="size-5" /> <T>{label}</T>
            </Link>
          ))}
          <Link
            href="/favoris"
            className="hover:bg-surface flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px]"
          >
            <Heart className="size-5" /> <T>{'Mes favoris'}</T>
          </Link>
          {['gerant', 'employe'].includes(profile.role) && (
            <Link
              href="/admin"
              className="text-brand-dark hover:bg-surface flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[15px] font-semibold"
            >
              <T>{'Back-office →'}</T>
            </Link>
          )}
          <div className="bg-line my-1.5 h-px" />
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push('/');
            }}
            className="hover:bg-surface flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-start text-[15px] text-[#555]"
          >
            <LogOut className="size-5" /> <T>{'Se déconnecter'}</T>
          </button>
        </nav>
        <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <h2 className="text-[26px] font-semibold">
            <T>{TABS.find((x) => x.key === tab)!.label}</T>
          </h2>
          {tab === 'commandes' && <Orders token={token} />}
          {tab === 'adresses' && <Addresses token={token} />}
          {tab === 'infos' && <Infos token={token} profile={profile} onSaved={setProfile} />}
        </section>
      </div>
    </div>
  );
}
