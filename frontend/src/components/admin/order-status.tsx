import { STATUS } from '@/components/account/status';
import { Badge } from './ui';

export const ORDER_STATUSES = [
  'nouvelle',
  'confirmee',
  'en_preparation',
  'en_livraison',
  'livree',
  'annulee',
  'retournee',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export { STATUS };

export function OrderBadge({ status }: { status: string }) {
  return <Badge className={STATUS[status]?.cls}>{STATUS[status]?.label ?? status}</Badge>;
}
