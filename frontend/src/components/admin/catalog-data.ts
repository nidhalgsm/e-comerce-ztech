'use client';

import { useAdminData } from './use-admin';

export interface AdminCategory {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  image_url: string | null;
  banner_url: string | null;
  position: number;
  show_in_home: boolean;
  is_active: boolean;
}
export interface AdminBrand {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  position: number;
  is_active: boolean;
}

/** Options de <select> : catégories principales puis sous-catégories indentées. */
export function categoryOptions(cats: AdminCategory[]) {
  const roots = cats.filter((c) => !c.parent_id);
  return roots.flatMap((r) => [
    { id: r.id, label: r.name },
    ...cats.filter((c) => c.parent_id === r.id).map((c) => ({ id: c.id, label: `— ${c.name}` })),
  ]);
}

export function useCatalogLists() {
  const cats = useAdminData<AdminCategory[]>('/categories');
  const brands = useAdminData<AdminBrand[]>('/brands');
  return {
    categories: cats.data ?? [],
    brands: brands.data ?? [],
    reloadCategories: cats.reload,
    reloadBrands: brands.reload,
  };
}

export const PRODUCT_STATUS = {
  active: { label: 'En ligne', cls: 'bg-[#ecfdf3] text-success' },
  arriving: { label: 'En arrivage', cls: 'bg-[#eef2ff] text-[#3730a3]' },
  hidden: { label: 'Masqué', cls: 'bg-surface text-muted' },
} as const;
