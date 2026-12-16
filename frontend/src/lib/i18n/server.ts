import { cookies } from 'next/headers';
import { LANG_COOKIE, makeT, type Lang } from './index';

export async function getLang(): Promise<Lang> {
  return (await cookies()).get(LANG_COOKIE)?.value === 'ar' ? 'ar' : 'fr';
}

/** Traduction dans un composant serveur : `const t = await getT();` */
export async function getT() {
  return makeT(await getLang());
}
