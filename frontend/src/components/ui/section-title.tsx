import { T } from '@/lib/i18n/client';
import Link from 'next/link';

/** Titre de section avec soulignement orange (mockup). */
export function SectionTitle({
  title,
  href,
  linkLabel = 'Voir tout',
  children,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="border-line flex flex-wrap items-end justify-between gap-x-4 border-b">
      <h2 className="border-brand-dark -mb-px border-b-[3px] pb-3 text-2xl font-bold">
        <T>{title}</T>
      </h2>
      {children}
      {href && (
        <Link
          href={href}
          className="text-brand-dark hover:text-brand-darker flex min-h-11 items-center text-sm font-semibold"
        >
          <T>{linkLabel}</T> →
        </Link>
      )}
    </div>
  );
}
