'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { PhonePlaceholder } from '@/components/ui/phone-placeholder';

export function ProductGallery({
  images,
  name,
}: {
  images: { url: string; alt: string | null }[];
  name: string;
}) {
  const [active, setActive] = useState(0);
  const main = images[active];
  return (
    <div className="flex flex-col gap-3.5">
      <div className="bg-surface relative grid aspect-square max-h-[600px] w-full place-items-center overflow-hidden rounded-2xl">
        {main ? (
          <Image
            src={main.url}
            alt={main.alt ?? name}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 640px"
            className="object-contain p-6"
          />
        ) : (
          <PhonePlaceholder className="h-1/2" />
        )}
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
          {images.map((im, i) => (
            <button
              key={im.url}
              type="button"
              aria-label={`Photo ${i + 1}`}
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={cn(
                'bg-surface relative aspect-square overflow-hidden rounded-xl border-2',
                i === active ? 'border-brand' : 'border-transparent',
              )}
            >
              <Image src={im.url} alt="" fill sizes="120px" className="object-contain p-1.5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
