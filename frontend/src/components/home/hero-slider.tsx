'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { Slide } from '@/lib/types';
import { T, useT } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/** Slider de l’accueil : 1 à 6 slides (photo ou vidéo) gérées dans le back-office. */
export function HeroSlider({ slides, seconds = 5 }: { slides: Slide[]; seconds?: number }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = slides.length;
  const go = useCallback((i: number) => setIndex(((i % n) + n) % n), [n]);

  useEffect(() => {
    if (paused || n < 2) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % n), seconds * 1000);
    return () => clearInterval(timer);
  }, [paused, n, seconds]);

  if (!n) {
    return (
      <div className="bg-surface text-muted grid aspect-[16/7] w-full place-items-center rounded-2xl text-sm">
        <T>{'Ajoutez des slides dans le back-office'}</T>
      </div>
    );
  }

  return (
    <section
      aria-roledescription="carrousel"
      aria-label={t('Offres à la une')}
      className="flex flex-col gap-3"
    >
      <div
        className="bg-surface relative aspect-[4/5] w-full overflow-hidden rounded-2xl sm:aspect-[16/7]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {slides.map((s, i) => {
          const content =
            s.media_type === 'video' ? (
              <video
                src={s.media_url}
                poster={s.poster_url ?? undefined}
                autoPlay
                muted
                loop
                playsInline
                preload={i === 0 ? 'auto' : 'none'}
                className="size-full object-cover"
              />
            ) : (
              <picture>
                {s.mobile_media_url && <source media="(max-width: 639px)" srcSet={s.mobile_media_url} />}
                <Image
                  src={s.media_url}
                  alt={s.alt ?? ''}
                  fill
                  priority={i === 0}
                  sizes="(max-width: 1280px) 100vw, 1232px"
                  className="object-cover"
                />
              </picture>
            );
          return (
            <div
              key={s.id}
              aria-hidden={i !== index}
              className={cn(
                'absolute inset-0 transition-opacity duration-700',
                i === index ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            >
              {s.link_url ? (
                <Link
                  href={s.link_url}
                  aria-label={s.alt ?? t('Voir l’offre')}
                  tabIndex={i === index ? 0 : -1}
                  className="block size-full"
                >
                  {content}
                </Link>
              ) : (
                content
              )}
            </div>
          );
        })}
        {n > 1 && (
          <>
            <button
              type="button"
              aria-label={t('Slide précédente')}
              onClick={() => go(index - 1)}
              className="absolute top-1/2 start-4 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white shadow-md max-sm:hidden"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              aria-label={t('Slide suivante')}
              onClick={() => go(index + 1)}
              className="absolute top-1/2 end-4 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white shadow-md max-sm:hidden"
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
      {n > 1 && (
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            aria-label={paused ? t('Relancer le défilement') : t('Mettre le défilement en pause')}
            onClick={() => setPaused((p) => !p)}
            className="grid size-11 place-items-center"
          >
            {paused ? <Play className="size-4 fill-current" /> : <Pause className="size-4 fill-current" />}
          </button>
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Slide ${i + 1}${i === index ? t(', affichée') : ''}`}
              onClick={() => go(i)}
              className="grid h-11 w-11 place-items-center"
            >
              <span
                className={cn('block h-1.5 w-8 rounded-full', i === index ? 'bg-brand' : 'bg-[#bdbdc2]')}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
