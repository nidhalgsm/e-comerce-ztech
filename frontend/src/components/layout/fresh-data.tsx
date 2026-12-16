'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Garde les données du site à jour côté client :
 *  - retour arrière / avant du navigateur → la page est redemandée au serveur ;
 *  - retour sur l’onglet ou l’application après une absence → rafraîchissement ;
 *  - clic sur un lien vers la page déjà affichée (ex. le logo sur l’accueil) → rafraîchissement ;
 *  - page restaurée depuis le cache du navigateur (iPhone, Android) → rechargement.
 */
export function FreshData() {
  const router = useRouter();
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    const refresh = () => router.refresh();

    const onPop = () => setTimeout(refresh, 0);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now();
      } else if (hiddenAt.current && Date.now() - hiddenAt.current > 15_000) {
        hiddenAt.current = null;
        refresh();
      }
    };

    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.origin !== window.location.origin) return;
      if (a.pathname === window.location.pathname && a.search === window.location.search && !a.hash) {
        setTimeout(refresh, 0);
      }
    };

    window.addEventListener('popstate', onPop);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('click', onClick, true);
    };
  }, [router]);

  return null;
}
