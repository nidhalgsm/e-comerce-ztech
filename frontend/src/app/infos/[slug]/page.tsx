import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Markdown } from '@/lib/markdown';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

const PAGES = [
  ['livraison-retours', 'Livraison & retours'],
  ['garantie', 'Garantie'],
  ['cgv', 'CGV'],
  ['confidentialite', 'Confidentialité'],
] as const;

type Props = { params: Promise<{ slug: string }> };
interface Page {
  slug: string;
  title: string;
  content: string;
  updated_at: string;
}

async function load(slug: string) {
  try {
    return await api<Page>(`/pages/${encodeURIComponent(slug)}`, { revalidate: 300 });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return { title: p.title };
}

export default async function InfoPage({ params }: Props) {
  const t = await getT();
  const { slug } = await params;
  const page = await load(slug);
  return (
    <div className="container-site flex flex-col gap-7 pt-5 pb-18">
      <Breadcrumb items={[{ label: page.title }]} />
      <div className="flex flex-wrap items-start gap-12">
        <nav
          aria-label={t('Pages d’information')}
          className="border-line flex w-full flex-col gap-1 rounded-[14px] border p-3 sm:w-[260px]"
        >
          {PAGES.map(([s, label]) => (
            <Link
              key={s}
              href={`/infos/${s}`}
              aria-current={s === slug ? 'page' : undefined}
              className={cn(
                'flex min-h-12 items-center rounded-xl px-3.5 text-[15px]',
                s === slug ? 'bg-brand-soft text-brand-darker font-semibold' : 'hover:bg-surface',
              )}
            >
              <T>{label}</T>
            </Link>
          ))}
          <Link href="/aide" className="text-brand-dark flex min-h-12 items-center px-3.5 font-semibold">
            <T>{'Une question ? Contactez-nous'}</T>
          </Link>
        </nav>
        <article className="flex max-w-3xl min-w-0 flex-1 flex-col gap-5">
          <div>
            <h1 className="text-[38px] font-bold tracking-tight">{page.title}</h1>
            <p className="text-muted mt-2 text-sm">
              <T>{'Dernière mise à jour :'}</T>{' '}
              {new Date(page.updated_at).toLocaleDateString('fr-TN', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
          <Markdown source={page.content} />
        </article>
      </div>
    </div>
  );
}
