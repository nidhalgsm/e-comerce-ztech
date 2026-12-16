'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import type { ProductCard } from '@/lib/types';
import { formatDT } from '@/lib/utils';
import { T, useT } from '@/lib/i18n/client';
import { PhonePlaceholder } from '@/components/ui/phone-placeholder';

/** Barre de recherche avec suggestions pendant la frappe. */
export function SearchBox() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [items, setItems] = useState<ProductCard[]>([]);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const boxRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      api<ProductCard[]>(`/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => {
          setItems(r);
          setOpen(true);
        })
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    const term = q.trim();
    if (term) router.push(`/recherche?q=${encodeURIComponent(term)}`);
  };

  const showList = open && q.trim().length >= 2;

  return (
    <form ref={boxRef} role="search" onSubmit={submit} className="relative flex-1 basis-[360px]">
      <div className="border-line focus-within:border-ink flex h-12 items-center overflow-hidden rounded-xl border-[1.5px]">
        <label htmlFor="site-search" className="sr-only">
          <T>{'Rechercher'}</T>
        </label>
        <input
          id="site-search"
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (e.target.value.trim().length < 2) setItems([]);
          }}
          onFocus={() => items.length && setOpen(true)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          placeholder={t('Rechercher un smartphone, un accessoire…')}
          autoComplete="off"
          aria-controls={listId}
          aria-expanded={showList}
          role="combobox"
          className="h-full min-w-0 flex-1 px-4 text-[15px] outline-none"
        />
        <button
          type="submit"
          aria-label={t('Rechercher')}
          className="bg-brand-dark grid h-full w-14 place-items-center text-white"
        >
          <Search className="size-5" strokeWidth={2.2} />
        </button>
      </div>
      {showList && (
        <div
          id={listId}
          className="border-line absolute inset-x-0 top-[54px] z-50 overflow-hidden rounded-xl border bg-white shadow-xl"
        >
          {items.length === 0 ? (
            <p className="text-muted p-4 text-sm">
              <T>{'Aucun produit pour «'}</T> {q} ».
            </p>
          ) : (
            <ul>
              {items.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/produit/${p.slug}`}
                    onClick={() => setOpen(false)}
                    className="hover:bg-surface flex items-center gap-3 px-4 py-2.5"
                  >
                    <span className="bg-surface grid size-11 shrink-0 place-items-center rounded-lg">
                      {p.image ? (
                        <Image
                          src={p.image}
                          alt=""
                          width={44}
                          height={44}
                          className="size-11 rounded-lg object-contain"
                        />
                      ) : (
                        <PhonePlaceholder className="h-8" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{p.name}</span>
                      <span className="text-muted text-xs">{p.brand}</span>
                    </span>
                    <span className="text-brand-dark text-sm font-bold">{formatDT(p.price)}</span>
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="submit"
                  className="border-line text-brand-dark hover:bg-surface w-full border-t px-4 py-3 text-start text-sm font-semibold"
                >
                  <T>{'Voir tous les résultats pour «'}</T> {q} » →
                </button>
              </li>
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
