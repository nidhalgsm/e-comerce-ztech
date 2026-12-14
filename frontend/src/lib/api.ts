import type { Category, Filters, HomeData, ProductDetail, ProductList, Settings, Brand } from './types';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

/** Appel de l’API (serveur ou navigateur). `revalidate` : cache Next.js en secondes. */
export async function api<T>(
  path: string,
  init: RequestInit & { revalidate?: number | false; token?: string } = {},
): Promise<T> {
  const { revalidate = 60, token, headers, ...rest } = init;
  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(typeof window === 'undefined' && rest.method === undefined
      ? revalidate === false
        ? { cache: 'no-store' as const }
        : { next: { revalidate } }
      : {}),
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Erreur du serveur', data.details);
  return data as T;
}

// ---------- Appels utilisés par les pages (côté serveur) ----------
export const getHome = () => api<HomeData>('/home');
export const getSettings = () => api<Settings>('/settings', { revalidate: 300 });
export const getCategories = () => api<Category[]>('/categories', { revalidate: 300 });
export const getCategory = (slug: string) =>
  api<Category & { description: string | null; parent: { name: string; slug: string } | null }>(
    `/categories/${encodeURIComponent(slug)}`,
    { revalidate: 300 },
  );
export const getBrands = () => api<Brand[]>('/brands', { revalidate: 300 });
export const getProduct = (slug: string) => api<ProductDetail>(`/products/${encodeURIComponent(slug)}`);
export const getFilters = (category?: string) =>
  api<Filters>(`/filters${category ? `?category=${encodeURIComponent(category)}` : ''}`, { revalidate: 300 });
export const getProducts = (params: URLSearchParams) =>
  api<ProductList>(`/products?${params.toString()}`, { revalidate: 30 });
