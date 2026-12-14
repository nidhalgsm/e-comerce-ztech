import type { ProductCard } from './types';

export interface ProductCompare extends ProductCard {
  specs: Record<string, string>;
  has5g: boolean;
  warranty: string | null;
  storages: number[];
  rams: number[];
  colors: string[];
}
