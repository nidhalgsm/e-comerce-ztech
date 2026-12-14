'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Markdown } from '@/lib/markdown';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import {
  Badge,
  Card,
  Drawer,
  Empty,
  PageHeader,
  Skeleton,
  TextArea,
  TextInput,
  Toggle,
  shortDate,
} from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface PageRow {
  slug: string;
  title: string;
  updated_at: string;
}
interface Faq {
  id: string;
  question: string;
  answer: string;
  position: number;
  is_active: boolean;
}

function PageEditor({ slug, onClose, onSaved }: { slug: string; onClose: () => void; onSaved: () => void }) {
  const { call, toast } = useAdmin();
  const [page, setPage] = useState<{ title: string; content: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const [err, setErr] = useState('');

  // Le contenu complet est lu sur l’API publique (le back-office ne renvoie que la liste)
  useEffect(() => {
    api<{ title: string; content: string }>(`/pages/${slug}`, { revalidate: false })
      .then((p) => setPage({ title: p.title, content: p.content }))
      .catch(() => setPage({ title: '', content: '' }));
  }, [slug]);

  const save = async () => {
    if (!page) return;
    try {
      await call(`/pages/${slug}`, { method: 'PUT', body: page });
      toast('Page enregistrée');
      onSaved();
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <Drawer
      open
      wide
      title={`Page /infos/${slug}`}
      onClose={onClose}
      footer={
        <>
          <a
            href={`/infos/${slug}`}
            target="_blank"
            rel="noopener"
            className="text-brand-dark mr-auto flex items-center text-sm font-semibold"
          >
            Voir sur le site
          </a>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={save} disabled={!page}>
            Enregistrer
          </Button>
        </>
      }
    >
      {!page ? (
        <Skeleton />
      ) : (
        <div className="flex flex-col gap-4">
          {err && <Alert>{err}</Alert>}
          <TextInput
            id="pg-title"
            label="Titre"
            required
            value={page.title}
            onChange={(e) => setPage({ ...page, title: e.target.value })}
          />
          <div className="flex gap-1.5" role="tablist" aria-label="Mode d’édition">
            {(
              [
                [false, 'Écrire'],
                [true, 'Aperçu'],
              ] as const
            ).map(([v, l]) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={preview === v}
                onClick={() => setPreview(v)}
                className={cn(
                  'h-9 rounded-full border px-4 text-sm',
                  preview === v ? 'border-ink bg-ink text-white' : 'border-line',
                )}
              >
                {l}
              </button>
            ))}
          </div>
          {preview ? (
            <div className="border-line min-h-[300px] rounded-xl border p-5">
              <Markdown source={page.content} />
            </div>
          ) : (
            <TextArea
              id="pg-content"
              label="Contenu"
              hint="## Titre · - liste · **gras** · une ligne vide entre les paragraphes"
              rows={18}
              value={page.content}
              onChange={(e) => setPage({ ...page, content: e.target.value })}
              className="font-mono"
            />
          )}
        </div>
      )}
    </Drawer>
  );
}

export default function ContentPage() {
  const { call, toast } = useAdmin();
  const pages = useAdminData<PageRow[]>('/pages');
  const faq = useAdminData<Faq[]>('/faq');
  const [slug, setSlug] = useState<string | null>(null);
  const [item, setItem] = useState<(Omit<Faq, 'id'> & { id?: string }) | null>(null);
  const [err, setErr] = useState('');

  const saveFaq = async () => {
    if (!item) return;
    const { id, ...body } = item;
    try {
      await call(id ? `/faq/${id}` : '/faq', { method: id ? 'PATCH' : 'POST', body });
      toast('Question enregistrée');
      setItem(null);
      faq.reload();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  const removeFaq = async () => {
    if (!item?.id || !window.confirm('Supprimer cette question ?')) return;
    await call(`/faq/${item.id}`, { method: 'DELETE' }).catch((e) => toast(errorText(e), 'error'));
    setItem(null);
    faq.reload();
  };
  const move = async (i: number, dir: -1 | 1) => {
    const list = [...(faq.data ?? [])];
    [list[i], list[i + dir]] = [list[i + dir]!, list[i]!];
    faq.setData(list.map((f, k) => ({ ...f, position: k })));
    try {
      await Promise.all(
        [list[i]!, list[i + dir]!].map((f) =>
          call(`/faq/${f.id}`, { method: 'PATCH', body: { position: list.indexOf(f) } }),
        ),
      );
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Pages et FAQ"
        subtitle="Textes des pages d’information (pied de page) et questions fréquentes de la page Aide."
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card title="Pages d’information">
          {!pages.data ? (
            <Skeleton className="h-40" />
          ) : (
            <ul className="divide-line flex flex-col divide-y">
              {pages.data.map((p) => (
                <li key={p.slug}>
                  <button
                    type="button"
                    onClick={() => setSlug(p.slug)}
                    className="flex min-h-14 w-full items-center justify-between gap-3 text-left"
                  >
                    <span>
                      <span className="block font-semibold">{p.title}</span>
                      <span className="text-muted text-[13px]">/infos/{p.slug}</span>
                    </span>
                    <span className="text-muted text-[13px]">Modifiée le {shortDate(p.updated_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Questions fréquentes"
          actions={
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setErr('');
                setItem({ question: '', answer: '', position: faq.data?.length ?? 0, is_active: true });
              }}
            >
              <Plus className="size-4" /> Ajouter
            </Button>
          }
        >
          {!faq.data ? (
            <Skeleton className="h-40" />
          ) : faq.data.length === 0 ? (
            <Empty>Aucune question.</Empty>
          ) : (
            <ul className="divide-line flex flex-col divide-y">
              {faq.data.map((f, i) => (
                <li key={f.id} className="flex items-center gap-2 py-1.5">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                      aria-label="Monter"
                      className="flex size-8 items-center justify-center disabled:opacity-30"
                    >
                      <ArrowUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={i === faq.data!.length - 1}
                      onClick={() => move(i, 1)}
                      aria-label="Descendre"
                      className="flex size-8 items-center justify-center disabled:opacity-30"
                    >
                      <ArrowDown className="size-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setErr('');
                      setItem(f);
                    }}
                    className={cn('min-h-12 flex-1 text-left text-[15px]', !f.is_active && 'text-muted')}
                  >
                    {f.question}
                  </button>
                  {!f.is_active && <Badge>Masquée</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {slug && (
        <PageEditor
          slug={slug}
          onClose={() => setSlug(null)}
          onSaved={() => {
            setSlug(null);
            pages.reload();
          }}
        />
      )}

      <Drawer
        open={Boolean(item)}
        title={item?.id ? 'Modifier la question' : 'Nouvelle question'}
        onClose={() => setItem(null)}
        footer={
          <>
            {item?.id && (
              <Button variant="ghost" className="mr-auto text-red-700" onClick={removeFaq}>
                Supprimer
              </Button>
            )}
            <Button variant="outline" onClick={() => setItem(null)}>
              Annuler
            </Button>
            <Button onClick={saveFaq}>Enregistrer</Button>
          </>
        }
      >
        {item && (
          <div className="flex flex-col gap-4">
            {err && <Alert>{err}</Alert>}
            <TextInput
              id="f-q"
              label="Question"
              required
              value={item.question}
              onChange={(e) => setItem({ ...item, question: e.target.value })}
            />
            <TextArea
              id="f-a"
              label="Réponse"
              required
              rows={6}
              value={item.answer}
              onChange={(e) => setItem({ ...item, answer: e.target.value })}
            />
            <Toggle
              label="Visible sur le site"
              checked={item.is_active}
              onChange={(v) => setItem({ ...item, is_active: v })}
            />
          </div>
        )}
      </Drawer>
    </>
  );
}
