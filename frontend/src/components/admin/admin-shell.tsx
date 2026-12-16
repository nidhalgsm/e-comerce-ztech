'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BellRing,
  Boxes,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderTree,
  Gauge,
  GalleryHorizontal,
  LogOut,
  Mail,
  Menu,
  Package,
  Settings,
  Star,
  Tag,
  Ticket,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { AdminContext, type Role } from './use-admin';

type Item = {
  href: string;
  label: string;
  icon: typeof Gauge;
  badge?: 'orders' | 'messages' | 'reviews' | 'alerts';
  manager?: boolean;
};
const NAV: { title: string; items: Item[] }[] = [
  {
    title: 'Ventes',
    items: [
      { href: '/admin', label: 'Tableau de bord', icon: Gauge },
      { href: '/admin/commandes', label: 'Commandes', icon: ClipboardList, badge: 'orders' },
      { href: '/admin/messages', label: 'Messages', icon: Mail, badge: 'messages' },
      { href: '/admin/clients', label: 'Clients', icon: Users },
      { href: '/admin/avis', label: 'Avis clients', icon: Star, badge: 'reviews' },
      { href: '/admin/alertes', label: 'Alertes de stock', icon: BellRing, badge: 'alerts' },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { href: '/admin/produits', label: 'Produits', icon: Package, manager: true },
      { href: '/admin/stock', label: 'Mouvements de stock', icon: Boxes, manager: true },
      { href: '/admin/categories', label: 'Catégories', icon: FolderTree, manager: true },
      { href: '/admin/marques', label: 'Marques', icon: Tag, manager: true },
    ],
  },
  {
    title: 'Site',
    items: [
      { href: '/admin/slider', label: 'Slider et bannières', icon: GalleryHorizontal, manager: true },
      { href: '/admin/promos', label: 'Codes promo', icon: Ticket, manager: true },
      { href: '/admin/contenu', label: 'Pages et FAQ', icon: FileText, manager: true },
    ],
  },
  {
    title: 'Réglages',
    items: [
      { href: '/admin/livraison', label: 'Livraison', icon: Truck, manager: true },
      { href: '/admin/parametres', label: 'Paramètres', icon: Settings, manager: true },
      { href: '/admin/equipe', label: 'Équipe', icon: UserCog, manager: true },
    ],
  },
];
const MANAGER_ONLY = NAV.flatMap((g) => g.items.filter((i) => i.manager).map((i) => i.href));

interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  role: Role;
}
interface Toast {
  id: number;
  text: string;
  kind: 'success' | 'error';
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { session, loading, token, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [denied, setDenied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [counts, setCounts] = useState({ orders: 0, messages: 0, reviews: 0, alerts: 0 });
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    if (!loading && !session) router.replace(`/connexion?retour=${encodeURIComponent(pathname)}`);
  }, [loading, session, router, pathname]);

  useEffect(() => {
    if (!token) return;
    api<Profile>('/me', { token })
      .then((p) => (p.role === 'client' ? setDenied(true) : setProfile(p)))
      .catch(() => setDenied(true));
  }, [token]);

  // Compteurs (nouvelles commandes, messages non lus, avis et alertes), rafraîchis chaque minute
  const loadCounts = useCallback(() => {
    if (!token) return;
    void Promise.all([
      api<{ ordersToConfirm: number; unreadMessages: number }>('/admin/dashboard', { token }),
      api<{ reviews: number; alerts: number }>('/admin/extras/counts', { token }).catch(() => ({
        reviews: 0,
        alerts: 0,
      })),
    ])
      .then(([d, x]) =>
        setCounts({
          orders: d.ordersToConfirm,
          messages: d.unreadMessages,
          reviews: x.reviews,
          alerts: x.alerts,
        }),
      )
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!token || !profile) return;
    loadCounts();
    const t = setInterval(loadCounts, 60_000);
    return () => clearInterval(t);
  }, [token, profile, pathname, loadCounts]);

  const toast = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3000);
  }, []);

  // Temps réel : nouvelle commande ou nouveau message → signal sonore + notification + compteurs
  useEffect(() => {
    if (!token || !profile) return;
    const sb = supabase();
    void sb.realtime.setAuth(token);
    const channel = sb
      .channel('backoffice')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        const o = payload.new as { number?: string; total?: number };
        ping();
        toast(`Nouvelle commande ${o.number ?? ''}`.trim());
        loadCounts();
        window.dispatchEvent(new CustomEvent('ztech:new-order'));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => {
        ping();
        toast('Nouveau message d’un client');
        loadCounts();
        window.dispatchEvent(new CustomEvent('ztech:new-message'));
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [token, profile, loadCounts, toast]);

  const ctx = useMemo(
    () =>
      token && profile
        ? {
            token,
            role: profile.role,
            userId: profile.id,
            name: [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Équipe',
            toast,
          }
        : null,
    [token, profile, toast],
  );

  if (denied)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="font-display text-2xl font-bold">Accès réservé à l’équipe Z.TECH</h1>
        <p className="text-muted">Ce compte n’a pas accès au back-office.</p>
        <Link href="/" className="text-brand-dark font-semibold">
          Retour au site
        </Link>
      </div>
    );
  if (!ctx)
    return (
      <div className="text-muted flex min-h-dvh items-center justify-center" role="status">
        Chargement du back-office…
      </div>
    );

  const isManager = ctx.role === 'gerant';
  const active = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href));
  const forbidden = !isManager && MANAGER_ONLY.some((h) => pathname.startsWith(h));

  const nav = (
    <nav aria-label="Back-office" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {NAV.map((g) => {
        const items = g.items.filter((i) => isManager || !i.manager);
        if (!items.length) return null;
        return (
          <div key={g.title} className="flex flex-col gap-0.5">
            <p className="text-muted px-3 pb-1 text-[12px] font-semibold tracking-wider uppercase">
              {g.title}
            </p>
            {items.map(({ href, label, icon: Icon, badge }) => {
              const n = badge ? counts[badge] : 0;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active(href) ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    'flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[15px]',
                    active(href)
                      ? 'bg-brand-soft text-brand-darker font-semibold'
                      : 'text-ink hover:bg-surface',
                  )}
                >
                  <Icon className="size-[18px] shrink-0" />
                  <span className="flex-1">{label}</span>
                  {n > 0 && (
                    <span className="bg-brand-dark flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold text-white">
                      {n}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-line flex flex-col gap-1 border-t p-3">
      <Link
        href="/"
        target="_blank"
        className="hover:bg-surface flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm"
      >
        <ExternalLink className="size-[18px]" /> Voir le site
      </Link>
      <div className="flex items-center gap-2 px-3 pt-1">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{ctx.name}</p>
          <p className="text-muted text-[13px]">{isManager ? 'Gérant' : 'Employé'}</p>
        </div>
        <button
          type="button"
          aria-label="Se déconnecter"
          title="Se déconnecter"
          onClick={async () => {
            await signOut();
            router.push('/connexion');
          }}
          className="hover:bg-surface flex size-10 items-center justify-center rounded-lg text-[#555]"
        >
          <LogOut className="size-[18px]" />
        </button>
      </div>
    </div>
  );

  return (
    <AdminContext.Provider value={ctx}>
      <div className="bg-surface flex min-h-dvh">
        <aside className="border-line sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col border-r bg-white lg:flex">
          <Link href="/admin" className="border-line flex h-16 items-center gap-2.5 border-b px-5">
            <Image src="/logo.png" alt="Z.TECH" width={110} height={32} className="h-7 w-auto" priority />
            <span className="bg-ink rounded-md px-1.5 py-0.5 text-[11px] font-bold text-white">ADMIN</span>
          </Link>
          {nav}
          {footer}
        </aside>

        {menuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu du back-office"
          >
            <button
              type="button"
              aria-label="Fermer le menu"
              className="absolute inset-0 bg-black/40"
              onClick={() => setMenuOpen(false)}
            />
            <div className="absolute inset-y-0 left-0 flex w-[280px] flex-col bg-white">
              <div className="border-line flex h-16 items-center justify-between border-b px-4">
                <Image src="/logo.png" alt="Z.TECH" width={110} height={32} className="h-7 w-auto" />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Fermer le menu"
                  className="flex size-10 items-center justify-center"
                >
                  <X className="size-5" />
                </button>
              </div>
              {nav}
              {footer}
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-line sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-white px-4 lg:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="hover:bg-surface flex size-10 items-center justify-center rounded-lg"
            >
              <Menu className="size-5" />
            </button>
            <Image src="/logo.png" alt="Z.TECH" width={96} height={28} className="h-6 w-auto" />
            {counts.orders > 0 && (
              <Link
                href="/admin/commandes?statut=nouvelle"
                className="bg-brand-dark ml-auto rounded-full px-3 py-1 text-xs font-bold text-white"
              >
                {counts.orders} à confirmer
              </Link>
            )}
          </header>
          <main
            id="contenu"
            className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {forbidden ? (
              <div className="flex flex-col items-start gap-3">
                <h1 className="font-display text-2xl font-bold">Réservé au gérant</h1>
                <p className="text-muted">Cette partie du back-office est accessible seulement au gérant.</p>
                <Button variant="outline" onClick={() => router.push('/admin')}>
                  Retour au tableau de bord
                </Button>
              </div>
            ) : (
              children
            )}
          </main>
        </div>

        <div aria-live="polite" className="fixed right-4 bottom-4 z-[60] flex flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              role={t.kind === 'error' ? 'alert' : 'status'}
              className={cn(
                'max-w-sm rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg',
                t.kind === 'error' ? 'bg-red-700' : 'bg-ink',
              )}
            >
              {t.text}
            </div>
          ))}
        </div>
      </div>
    </AdminContext.Provider>
  );
}

/** Petit signal sonore (sans fichier audio). Silencieux si le navigateur bloque le son. */
function ping() {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ac = new Ctx();
    const notes = [880, 1320];
    notes.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = ac.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.17);
    });
    setTimeout(() => void ac.close(), 800);
  } catch {
    /* son indisponible */
  }
}
