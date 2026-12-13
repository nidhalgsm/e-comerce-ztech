/** Format commun d’une « carte produit » renvoyée au frontend. */
export interface ProductCard {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  brandSlug: string | null;
  category: string | null;
  price: number | null;
  compareAt: number | null;
  status: 'active' | 'arriving' | 'hidden';
  inStock: boolean;
  image: string | null;
}

interface SearchRow {
  id: string;
  name: string;
  slug: string;
  brand_name: string | null;
  brand_slug: string | null;
  category_name: string | null;
  price_from: number | null;
  compare_at_from: number | null;
  status: ProductCard['status'];
  total_stock: number;
  image_url: string | null;
}

export const fromSearchRow = (r: SearchRow): ProductCard => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  brand: r.brand_name,
  brandSlug: r.brand_slug,
  category: r.category_name,
  price: r.price_from === null ? null : Number(r.price_from),
  compareAt: r.compare_at_from === null ? null : Number(r.compare_at_from),
  status: r.status,
  inStock: r.status === 'active' && r.total_stock > 0,
  image: r.image_url,
});

/** Colonnes à sélectionner sur `products` pour construire une carte. */
export const CARD_SELECT =
  'id, name, slug, price_from, compare_at_from, status, total_stock, brand:brands(name, slug), category:categories(name), images:product_images(url, position)';

interface TableRow {
  id: string;
  name: string;
  slug: string;
  price_from: number | null;
  compare_at_from: number | null;
  status: ProductCard['status'];
  total_stock: number;
  brand: { name: string; slug: string } | null;
  category: { name: string } | null;
  images: { url: string; position: number }[] | null;
}

export const fromTableRow = (r: TableRow): ProductCard =>
  fromSearchRow({
    ...r,
    brand_name: r.brand?.name ?? null,
    brand_slug: r.brand?.slug ?? null,
    category_name: r.category?.name ?? null,
    image_url: [...(r.images ?? [])].sort((a, b) => a.position - b.position)[0]?.url ?? null,
  });
