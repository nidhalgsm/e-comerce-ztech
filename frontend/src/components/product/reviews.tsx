'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import type { Review } from '@/lib/types';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Alert, Field, inputClass } from '@/components/ui/field';
import { T, useT } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span
      className={cn('inline-flex items-center gap-0.5', className)}
      aria-label={`${value.toLocaleString('fr-FR')} sur 5`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden="true"
          className={cn(
            'size-4',
            i <= Math.round(value) ? 'fill-[#f59e0b] text-[#f59e0b]' : 'text-[#d4d4d8]',
          )}
        />
      ))}
    </span>
  );
}

/** Note moyenne, lien vers les avis (sous le titre de la fiche produit). */
export function RatingSummary({ rating }: { rating: { average: number; count: number } | null }) {
  if (!rating) return null;
  return (
    <a href="#avis" className="flex items-center gap-2 self-start text-sm text-[#555] hover:underline">
      <Stars value={rating.average} />
      <span>
        {rating.average.toLocaleString('fr-FR')} · {rating.count} <T>{'avis'}</T>
      </span>
    </a>
  );
}

/** Liste des avis publiés. Seuls les clients d’une commande livrée peuvent en laisser un. */
export function ReviewList({
  productId,
  initial,
  rating,
}: {
  productId: string;
  initial: Review[];
  rating: { average: number; count: number } | null;
}) {
  const [reviews, setReviews] = useState(initial);
  const [page, setPage] = useState(1);
  const total = rating?.count ?? initial.length;

  const more = async () => {
    const next = page + 1;
    const r = await api<{ reviews: Review[] }>(`/products/${productId}/reviews?page=${next}`);
    setReviews((list) => [...list, ...r.reviews]);
    setPage(next);
  };

  return (
    <section id="avis" className="flex scroll-mt-6 flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-[26px] font-semibold">
          <T>{'Avis clients'}</T>
        </h2>
        {rating && (
          <div className="flex items-center gap-2">
            <Stars value={rating.average} className="[&_svg]:size-5" />
            <span className="font-semibold">{rating.average.toLocaleString('fr-FR')} / 5</span>
            <span className="text-muted text-sm">
              ({rating.count} <T>{'avis)'}</T>
            </span>
          </div>
        )}
      </div>
      {reviews.length === 0 ? (
        <p className="text-muted text-sm">
          <T>
            {
              'Aucun avis pour l’instant. Les avis viennent uniquement de clients dont la commande a été livrée.'
            }
          </T>
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id} className="border-line flex flex-col gap-2 rounded-[14px] border p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{r.author_name}</span>
                <Stars value={r.rating} />
              </div>
              <span className="text-success text-xs font-semibold">
                <T>{'Achat vérifié'}</T>
              </span>
              {r.comment && (
                <p className="text-[15px] leading-relaxed whitespace-pre-line text-[#444]">{r.comment}</p>
              )}
              {r.reply && (
                <p className="bg-surface rounded-lg p-3 text-sm text-[#555]">
                  <strong className="text-ink">
                    <T>{'Réponse de Z.TECH :'}</T>{' '}
                  </strong>
                  {r.reply}
                </p>
              )}
              <span className="text-muted text-xs">{new Date(r.created_at).toLocaleDateString('fr-FR')}</span>
            </li>
          ))}
        </ul>
      )}
      {reviews.length < total && (
        <Button variant="outline" className="self-start" onClick={more}>
          <T>{'Voir plus d’avis'}</T>
        </Button>
      )}
    </section>
  );
}

export interface ReviewableItem {
  product_id: string;
  name: string;
  variant: string | null;
  slug: string | null;
  image: string | null;
  review: { rating: number; comment: string | null; status: string } | null;
}

/** Formulaire d’avis pour les produits d’une commande livrée.
 *  `send` poste l’avis (compte client ou numéro + téléphone). */
export function ReviewForms({
  items,
  send,
}: {
  items: ReviewableItem[];
  send: (body: { product_id: string; rating: number; comment?: string }) => Promise<unknown>;
}) {
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold">
        <T>{'Donnez votre avis'}</T>
      </h3>
      {items.map((it) => (
        <ReviewForm key={it.product_id} item={it} send={send} />
      ))}
    </div>
  );
}

function ReviewForm({
  item,
  send,
}: {
  item: ReviewableItem;
  send: (body: { product_id: string; rating: number; comment?: string }) => Promise<unknown>;
}) {
  const t = useT();
  const [rating, setRating] = useState(item.review?.rating ?? 0);
  const [state, setState] = useState<{ ok?: boolean; msg?: string; busy?: boolean }>(
    item.review
      ? {
          ok: true,
          msg:
            item.review.status === 'publie'
              ? t('Votre avis est publié.')
              : t('Avis envoyé, en cours de vérification.'),
        }
      : {},
  );
  const locked = item.review?.status === 'publie';

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rating) {
      setState({ msg: t('Choisissez une note de 1 à 5 étoiles') });
      return;
    }
    const comment = String(new FormData(e.currentTarget).get('comment') ?? '').trim();
    setState({ busy: true });
    try {
      await send({ product_id: item.product_id, rating, comment: comment || undefined });
      setState({ ok: true, msg: t('Merci ! Votre avis sera publié après vérification.') });
    } catch (err) {
      setState({ msg: err instanceof ApiError ? err.message : t('Envoi impossible, réessayez') });
    }
  };

  return (
    <form onSubmit={submit} className="border-line flex flex-col gap-3 rounded-[14px] border p-4">
      <div>
        <p className="font-semibold">{item.name}</p>
        {item.variant && <p className="text-muted text-sm">{item.variant}</p>}
      </div>
      <div role="radiogroup" aria-label={t('Note')} className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={rating === i}
            aria-label={`${i} étoile${i > 1 ? 's' : ''}`}
            disabled={locked}
            onClick={() => setRating(i)}
            className="grid size-10 place-items-center"
          >
            <Star
              className={cn('size-7', i <= rating ? 'fill-[#f59e0b] text-[#f59e0b]' : 'text-[#d4d4d8]')}
            />
          </button>
        ))}
      </div>
      {!locked && (
        <>
          <Field label={t('Votre avis')} name="comment" optional>
            <textarea
              id="f-comment"
              name="comment"
              rows={3}
              maxLength={1500}
              defaultValue={item.review?.comment ?? ''}
              className={cn(inputClass, 'h-auto py-3')}
            />
          </Field>
          <Button type="submit" size="sm" disabled={state.busy} className="self-start">
            {item.review ? t('Modifier mon avis') : t('Publier mon avis')}
          </Button>
        </>
      )}
      {state.msg && <Alert kind={state.ok ? 'success' : 'error'}>{state.msg}</Alert>}
    </form>
  );
}
