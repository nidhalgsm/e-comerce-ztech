import { AR } from './ar';

export type Lang = 'fr' | 'ar';
export const LANG_COOKIE = 'lang';

/** Traduit un texte français. Le texte français sert de clé ; sans traduction, il reste en français.
 *  `{n}`, `{name}`… sont remplacés par les valeurs données. */
export function translate(lang: Lang, text: string, vars?: Record<string, string | number>) {
  let out = lang === 'ar' ? (AR[text.trim()] ?? text) : text;
  if (lang === 'ar' && out !== text && /^\s/.test(text)) out = ` ${out}`;
  if (lang === 'ar' && out !== text && /\s$/.test(text)) out = `${out} `;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  return out;
}

export type TFn = (text: string, vars?: Record<string, string | number>) => string;
export const makeT =
  (lang: Lang): TFn =>
  (text, vars) =>
    translate(lang, text, vars);
