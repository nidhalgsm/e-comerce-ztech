'use client';

import { useSyncExternalStore } from 'react';

/** true une fois dans le navigateur : évite les écarts serveur/navigateur pour les données du localStorage. */
export function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
