export type ProductStatus = 'active' | 'arriving' | 'hidden';

export interface ProductCard {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  brandSlug: string | null;
  category: string | null;
  price: number | null;
  compareAt: number | null;
  status: ProductStatus;
  inStock: boolean;
  image: string | null;
}

export interface Slide {
  id: string;
  media_type: 'image' | 'video';
  media_url: string;
  mobile_media_url: string | null;
  poster_url: string | null;
  alt: string | null;
  link_url: string | null;
}

export interface Category {
  id: string;
  parent_id?: string | null;
  name: string;
  slug: string;
  icon?: string | null;
  image_url?: string | null;
  banner_url?: string | null;
  children?: Category[];
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
}

export interface HomeData {
  slides: Slide[];
  banners: { id: string; slot: string; image_url: string; alt: string | null; link_url: string | null }[];
  categories: Category[];
  bestSellers: ProductCard[];
  newArrivals: ProductCard[];
  brands: Brand[];
}

export interface Variant {
  id: string;
  sku: string | null;
  color_name: string | null;
  color_hex: string | null;
  storage_gb: number | null;
  ram_gb: number | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  is_default: boolean;
  available: boolean;
}

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  specs: Record<string, string>;
  has_5g: boolean;
  status: ProductStatus;
  warranty: string | null;
  seo_title: string | null;
  seo_description: string | null;
  price_from: number | null;
  compare_at_from: number | null;
  brand: { name: string; slug: string; logo_url: string | null } | null;
  category: { name: string; slug: string } | null;
  images: { url: string; alt: string | null }[];
  variants: Variant[];
  related: ProductCard[];
  compatible_with: string[];
  accessories: ProductCard[];
  rating: { average: number; count: number } | null;
  reviews: Review[];
}

export interface Review {
  id: string;
  author_name: string;
  rating: number;
  comment: string | null;
  reply: string | null;
  created_at: string;
}

export interface ProductList {
  items: ProductCard[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
}

export interface Filters {
  brands: { slug: string; name: string; count: number }[];
  storage: number[];
  ram: number[];
  colors: { name: string; hex: string | null }[];
  price: { min: number | null; max: number | null };
  in_stock: number;
  arriving: number;
}

export interface Settings {
  store: {
    name?: string;
    phone?: string;
    whatsapp?: string;
    email?: string;
    address?: string;
    hours?: string;
    map_url?: string | null;
    map_query?: string | null;
  };
  shipping: {
    default_fee?: number;
    free_from?: number | null;
    delay_grand_tunis?: string;
    delay_other?: string;
    store_pickup?: boolean;
  };
  social: {
    facebook?: string | null;
    instagram?: string | null;
    tiktok?: string | null;
    youtube?: string | null;
  };
  home: { slider_autoplay_seconds?: number };
  orders: { allow_preorder: boolean };
}
