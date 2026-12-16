'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronRight, Menu, X } from 'lucide-react';
import type { Category } from '@/lib/types';
import { cn } from '@/lib/utils';
import { T, useT } from '@/lib/i18n/client';
import { CategoryIcon } from './category-icon';

/** Bouton « Toutes les catégories » + panneau (ordinateur) ou tiroir (mobile). */
export function MegaMenu({ categories }: { categories: Category[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  // Fermer en changeant de page, avec Échap ou en cliquant ailleurs
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  const current = categories[active];

  return (
    <div ref={ref} className="relative z-40">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mega-menu"
        className="bg-brand-dark hover:bg-brand-darker flex h-[52px] items-center gap-2.5 px-5 text-sm font-bold text-white"
      >
        <Menu className="size-5" />
        <span className="hidden sm:inline">
          <T>{'Toutes les catégories'}</T>
        </span>
        <span className="sm:hidden">
          <T>{'Catégories'}</T>
        </span>
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <>
          {/* Ordinateur */}
          <div
            id="mega-menu"
            className="border-line border-t-brand-dark text-ink absolute top-[52px] start-0 hidden w-[min(1232px,calc(100vw-48px))] overflow-hidden rounded-b-2xl border border-t-[3px] bg-white shadow-2xl lg:flex"
          >
            <nav
              aria-label={t('Catégories')}
              className="border-line w-[290px] shrink-0 border-e bg-[#fafafa] p-2.5"
            >
              {categories.map((c, i) => (
                <Link
                  key={c.id}
                  href={`/categorie/${c.slug}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  className={cn(
                    'flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-sm',
                    i === active
                      ? 'bg-brand-soft text-brand-darker font-semibold'
                      : 'font-medium hover:bg-white',
                  )}
                >
                  <CategoryIcon
                    name={c.icon}
                    className={cn('size-5', i === active ? 'text-brand-dark' : 'text-muted')}
                  />
                  <span className="flex-1">{c.name}</span>
                  <ChevronRight className="text-muted size-4" />
                </Link>
              ))}
              <Link
                href="/promos"
                className="text-brand-dark mt-1 flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-sm font-semibold hover:bg-white"
              >
                <T>{'Promos →'}</T>
              </Link>
            </nav>
            {current && (
              <div className="flex flex-1 flex-col gap-5 p-7">
                <div className="flex items-center justify-between">
                  <Link href={`/categorie/${current.slug}`} className="font-display text-2xl font-semibold">
                    {current.name}
                  </Link>
                  <Link href={`/categorie/${current.slug}`} className="text-brand-dark text-sm font-semibold">
                    <T>{'Tout voir →'}</T>
                  </Link>
                </div>
                {current.children?.length ? (
                  <ul className="grid grid-cols-3 gap-x-8 gap-y-1">
                    {current.children.map((s) => (
                      <li key={s.id}>
                        <Link
                          href={`/categorie/${s.slug}`}
                          className="hover:text-brand-dark flex min-h-9 items-center text-[15px] text-[#3f3f46]"
                        >
                          {s.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted text-sm">
                    <T>{'Découvrez toute la sélection'}</T> {current.name}.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Mobile : tiroir */}
          <div className="fixed inset-0 z-50 bg-black/45 lg:hidden" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label={t('Catégories')}
            className="text-ink fixed inset-y-0 start-0 z-50 flex w-[min(360px,88vw)] flex-col bg-white lg:hidden"
          >
            <div className="border-line flex items-center justify-between border-b px-4 py-3">
              <span className="font-display text-lg font-semibold">
                <T>{'Catégories'}</T>
              </span>
              <button
                type="button"
                aria-label={t('Fermer')}
                onClick={() => setOpen(false)}
                className="grid size-11 place-items-center"
              >
                <X className="size-6" />
              </button>
            </div>
            <ul className="flex-1 overflow-y-auto p-2">
              {categories.map((c) => (
                <li key={c.id} className="border-line border-b last:border-0">
                  <div className="flex items-center">
                    <Link
                      href={`/categorie/${c.slug}`}
                      className="flex min-h-12 flex-1 items-center gap-3 px-2 font-medium"
                    >
                      <CategoryIcon name={c.icon} className="text-brand-dark size-5" />
                      {c.name}
                    </Link>
                    {c.children?.length ? (
                      <button
                        type="button"
                        aria-label={`Sous-catégories ${c.name}`}
                        aria-expanded={expanded === c.id}
                        onClick={() => setExpanded(expanded === c.id ? null : c.id)}
                        className="grid size-12 place-items-center"
                      >
                        <ChevronDown
                          className={cn('size-5 transition-transform', expanded === c.id && 'rotate-180')}
                        />
                      </button>
                    ) : null}
                  </div>
                  {expanded === c.id && (
                    <ul className="pb-2 ps-10">
                      {c.children?.map((s) => (
                        <li key={s.id}>
                          <Link
                            href={`/categorie/${s.slug}`}
                            className="flex min-h-10 items-center text-sm text-[#3f3f46]"
                          >
                            {s.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
