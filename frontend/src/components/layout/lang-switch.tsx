'use client';

import { Languages } from 'lucide-react';
import { useLang, useSwitchLang } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/** Bouton Français / العربية (bandeau du haut). */
export function LangSwitch({ className }: { className?: string }) {
  const lang = useLang();
  const switchLang = useSwitchLang();
  const next = lang === 'ar' ? 'fr' : 'ar';
  return (
    <button
      type="button"
      lang={next}
      onClick={() => switchLang(next)}
      className={cn(
        'flex h-7 items-center gap-1.5 rounded-full px-2 hover:bg-white/10 hover:text-white',
        className,
      )}
    >
      <Languages className="size-3.5" aria-hidden="true" />
      {lang === 'ar' ? 'Français' : 'العربية'}
    </button>
  );
}
