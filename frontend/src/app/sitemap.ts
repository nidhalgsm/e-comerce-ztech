import type { MetadataRoute } from 'next';
import { api } from '@/lib/api';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

type Row = { slug: string; updated_at: string };

/** sitemap.xml : pages fixes, catégories et produits (régénéré toutes les heures). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await api<{ products: Row[]; categories: Row[] }>('/sitemap', { revalidate: 3600 }).catch(
    () => ({ products: [], categories: [] }),
  );
  const fixed = [
    '',
    '/promos',
    '/marques',
    '/aide',
    '/infos/livraison-retours',
    '/infos/garantie',
    '/infos/cgv',
  ];
  return [
    ...fixed.map((p) => ({
      url: `${SITE_URL}${p}`,
      changeFrequency: 'daily' as const,
      priority: p === '' ? 1 : 0.5,
    })),
    ...data.categories.map((c) => ({
      url: `${SITE_URL}/categorie/${c.slug}`,
      lastModified: c.updated_at,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
    ...data.products.map((p) => ({
      url: `${SITE_URL}/produit/${p.slug}`,
      lastModified: p.updated_at,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
  ];
}

export const revalidate = 3600;
