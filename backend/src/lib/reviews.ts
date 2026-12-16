import { z } from 'zod';
import { db } from './supabase.js';
import { HttpError, fromDb } from './http.js';
import { optionalText } from './validation.js';

export interface OrderRef {
  id: string;
  number: string;
  status: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
}

const ORDER_COLS = 'id, number, status, user_id, first_name, last_name, phone';

/** Commande retrouvée par numéro + téléphone (client sans compte). */
export async function orderByNumberPhone(number: string, phone: string): Promise<OrderRef> {
  const { data, error } = await db
    .from('orders')
    .select(ORDER_COLS)
    .eq('number', number.trim().toUpperCase())
    .maybeSingle();
  if (error) fromDb(error);
  const last8 = (s: string) => s.replace(/\D/g, '').slice(-8);
  if (!data || last8(data.phone) !== last8(phone))
    throw new HttpError(404, 'Aucune commande ne correspond à ce numéro et ce téléphone');
  return data;
}

/** Commande d’un client connecté. */
export async function orderOfUser(number: string, userId: string): Promise<OrderRef> {
  const { data, error } = await db
    .from('orders')
    .select(ORDER_COLS)
    .eq('number', number.trim().toUpperCase())
    .eq('user_id', userId)
    .maybeSingle();
  if (error) fromDb(error);
  if (!data) throw new HttpError(404, 'Commande introuvable');
  return data;
}

/** Produits d’une commande livrée que le client peut noter (un avis par produit et par commande). */
export async function reviewableItems(order: OrderRef) {
  if (order.status !== 'livree') return { delivered: false, items: [] };
  const [{ data: items, error }, { data: done, error: e2 }] = await Promise.all([
    db
      .from('order_items')
      .select(
        'product_id, product_name, variant_label, product:products(slug, status, images:product_images(url, position))',
      )
      .eq('order_id', order.id),
    db.from('product_reviews').select('product_id, rating, comment, status').eq('order_id', order.id),
  ]);
  if (error) fromDb(error);
  if (e2) fromDb(e2);
  const byProduct = new Map((done ?? []).map((r) => [r.product_id as string, r]));
  const seen = new Set<string>();
  return {
    delivered: true,
    items: (items ?? [])
      .filter((i) => i.product_id && !seen.has(i.product_id) && seen.add(i.product_id))
      .map((i) => {
        const p = i.product as unknown as {
          slug: string;
          images: { url: string; position: number }[];
        } | null;
        const review = byProduct.get(i.product_id!);
        return {
          product_id: i.product_id,
          name: i.product_name,
          variant: i.variant_label,
          slug: p?.slug ?? null,
          image: [...(p?.images ?? [])].sort((a, b) => a.position - b.position)[0]?.url ?? null,
          review: review ? { rating: review.rating, comment: review.comment, status: review.status } : null,
        };
      }),
  };
}

export const reviewBody = z.object({
  product_id: z.uuid(),
  rating: z.number().int().min(1).max(5),
  comment: optionalText(1500),
  name: optionalText(60),
});

/** Enregistre l’avis (publié après validation par la boutique). Le prénom + l’initiale du nom par défaut. */
export async function saveReview(order: OrderRef, body: z.infer<typeof reviewBody>, userId?: string) {
  const { items, delivered } = await reviewableItems(order);
  if (!delivered) throw new HttpError(403, 'Vous pourrez donner votre avis une fois la commande livrée');
  const item = items.find((i) => i.product_id === body.product_id);
  if (!item) throw new HttpError(403, 'Ce produit ne fait pas partie de cette commande');
  if (item.review?.status === 'publie')
    throw new HttpError(409, 'Votre avis est déjà publié pour ce produit');
  const author = body.name ?? `${order.first_name} ${order.last_name.slice(0, 1).toUpperCase()}.`;
  const { error } = await db.from('product_reviews').upsert(
    {
      product_id: body.product_id,
      order_id: order.id,
      user_id: userId ?? order.user_id,
      author_name: author,
      rating: body.rating,
      comment: body.comment ?? null,
      status: 'en_attente',
    },
    { onConflict: 'product_id,order_id' },
  );
  if (error) fromDb(error);
}
