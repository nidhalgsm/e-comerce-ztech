'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, EyeOff, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import { Empty, PageHeader, Skeleton, shortDate, textareaClass } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';
import { Stars } from '@/components/product/reviews';

type Status = 'en_attente' | 'publie' | 'masque';
interface Review {
  id: string;
  author_name: string;
  rating: number;
  comment: string | null;
  reply: string | null;
  status: Status;
  created_at: string;
  product: { name: string; slug: string } | null;
  order: { number: string } | null;
}

export default function ReviewsPage() {
  const { call, toast } = useAdmin();
  const [status, setStatus] = useState<Status>('en_attente');
  const { data, setData, error } = useAdminData<Review[]>(`/reviews?status=${status}`);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const update = async (r: Review, patch: { status?: Status; reply?: string }, label: string) => {
    try {
      await call(`/reviews/${r.id}`, { method: 'PATCH', body: patch });
      setData((list) =>
        (list ?? [])
          .map((x) => (x.id === r.id ? { ...x, ...patch, reply: patch.reply ?? x.reply } : x))
          .filter((x) => x.status === status),
      );
      toast(label);
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };
  const remove = async (r: Review) => {
    if (!window.confirm('Supprimer définitivement cet avis ?')) return;
    try {
      await call(`/reviews/${r.id}`, { method: 'DELETE' });
      setData((list) => (list ?? []).filter((x) => x.id !== r.id));
      toast('Avis supprimé');
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Avis clients"
        subtitle="Seuls les clients dont la commande est livrée peuvent laisser un avis. Un avis apparaît sur le site après votre validation."
      />
      <div className="mb-5 flex gap-1.5" role="tablist" aria-label="Filtrer les avis">
        {(
          [
            ['en_attente', 'À valider'],
            ['publie', 'Publiés'],
            ['masque', 'Masqués'],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={status === v}
            onClick={() => setStatus(v)}
            className={cn(
              'h-10 rounded-full border px-4 text-sm font-medium',
              status === v ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink bg-white',
            )}
          >
            {l}
          </button>
        ))}
      </div>
      {error && <Alert>{error}</Alert>}
      {!data && !error && <Skeleton className="h-60" />}
      {data?.length === 0 && <Empty>Aucun avis dans cette liste.</Empty>}
      <ul className="flex flex-col gap-4">
        {data?.map((r) => (
          <li key={r.id} className="border-line flex flex-col gap-3 rounded-[14px] border bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <Stars value={r.rating} />
                <strong>{r.author_name}</strong>
                <span className="text-muted text-sm">
                  {shortDate(r.created_at)}
                  {r.order && ` · commande ${r.order.number}`}
                </span>
              </div>
              {r.product && (
                <Link
                  href={`/produit/${r.product.slug}`}
                  target="_blank"
                  className="text-brand-dark text-sm font-semibold"
                >
                  {r.product.name}
                </Link>
              )}
            </div>
            {r.comment ? (
              <p className="leading-relaxed whitespace-pre-line">{r.comment}</p>
            ) : (
              <p className="text-muted text-sm">Note sans commentaire.</p>
            )}
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Réponse de la boutique (facultatif, visible sur le site)
              <textarea
                rows={2}
                className={textareaClass}
                value={replies[r.id] ?? r.reply ?? ''}
                onChange={(e) => setReplies({ ...replies, [r.id]: e.target.value })}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {r.status !== 'publie' && (
                <Button
                  size="sm"
                  onClick={() =>
                    update(r, { status: 'publie', reply: replies[r.id] ?? r.reply ?? '' }, 'Avis publié')
                  }
                >
                  <Check className="size-4" /> Publier
                </Button>
              )}
              {r.status === 'publie' && replies[r.id] !== undefined && (
                <Button size="sm" onClick={() => update(r, { reply: replies[r.id] }, 'Réponse enregistrée')}>
                  Enregistrer la réponse
                </Button>
              )}
              {r.status !== 'masque' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => update(r, { status: 'masque' }, 'Avis masqué')}
                >
                  <EyeOff className="size-4" /> Masquer
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => remove(r)}>
                <Trash2 className="size-4" /> Supprimer
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
