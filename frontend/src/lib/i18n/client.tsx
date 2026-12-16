'use client';

import { createContext, useCallback, useContext, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { LANG_COOKIE, makeT, type Lang } from './index';

const LangContext = createContext<Lang>('fr');

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** Traduction dans un composant client : `const t = useT();` */
export function useT() {
  const lang = useLang();
  return useMemo(() => makeT(lang), [lang]);
}

/** Texte traduit, utilisable dans les composants serveur et client : `<T>Panier</T>`. */
export function T({ children, vars }: { children: string; vars?: Record<string, string | number> }) {
  return <>{useT()(children, vars)}</>;
}

/** Change la langue du site (cookie valable 1 an) et recharge la page. */
export function useSwitchLang() {
  const router = useRouter();
  return useCallback(
    (lang: Lang) => {
      document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    },
    [router],
  );
}
