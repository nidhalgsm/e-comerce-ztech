'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import type { AdminCategory } from '@/components/admin/catalog-data';
import { MediaInput } from '@/components/admin/upload';
import {
  Badge,
  Drawer,
  Empty,
  Label,
  PageHeader,
  Skeleton,
  TextArea,
  TextInput,
  Toggle,
  inputClass,
} from '@/components/admin/ui';
import { CategoryIcon } from '@/components/layout/category-icon';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

type Form = Omit<AdminCategory, 'id' | 'position'> & { id?: string; position: string };
const ICONS = [
  'smartphone',
  'tablet',
  'watch',
  'headphones',
  'zap',
  'shield',
  'car',
  'hard-drive',
  'gamepad-2',
];
const blank = (parent_id: string | null = null): Form => ({
  parent_id,
  name: '',
  slug: '',
  description: '',
  icon: '',
  image_url: null,
  banner_url: null,
  position: '0',
  show_in_home: false,
  is_active: true,
});

export default function CategoriesPage() {
  const { call, toast } = useAdmin();
  const { data, error, reload } = useAdminData<AdminCategory[]>('/categories');
  const [form, setForm] = useState<Form | null>(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => f && { ...f, [k]: v });

  const roots = (data ?? []).filter((c) => !c.parent_id);
  const children = (id: string) => (data ?? []).filter((c) => c.parent_id === id);

  const save = async () => {
    if (!form) return;
    setBusy(true);
    setFormError('');
    const { id, ...rest } = form;
    const body = {
      ...rest,
      slug: rest.slug.trim() || undefined,
      description: rest.description?.trim() || null,
      icon: rest.icon?.trim() || null,
      position: Number(rest.position) || 0,
    };
    try {
      await call(id ? `/categories/${id}` : '/categories', { method: id ? 'PATCH' : 'POST', body });
      toast(id ? 'Catégorie enregistrée' : 'Catégorie créée');
      setForm(null);
      reload();
    } catch (e) {
      setFormError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (
      !form?.id ||
      !window.confirm(`Supprimer la catégorie « ${form.name} » ? Ses produits resteront, sans catégorie.`)
    )
      return;
    try {
      await call(`/categories/${form.id}`, { method: 'DELETE' });
      toast('Catégorie supprimée');
      setForm(null);
      reload();
    } catch (e) {
      setFormError(errorText(e));
    }
  };

  const edit = (c: AdminCategory) => {
    setFormError('');
    setForm({ ...c, description: c.description ?? '', icon: c.icon ?? '', position: String(c.position) });
  };

  const line = (c: AdminCategory, sub = false) => (
    <button
      key={c.id}
      type="button"
      onClick={() => edit(c)}
      className={cn(
        'hover:bg-surface flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left',
        sub && 'pl-11',
      )}
    >
      {!sub && (
        <span className="bg-surface flex size-8 items-center justify-center rounded-lg">
          <CategoryIcon name={c.icon} className="size-4" />
        </span>
      )}
      <span className={cn('flex-1', !sub && 'font-semibold', !c.is_active && 'text-muted line-through')}>
        {c.name}
      </span>
      {c.show_in_home && <Badge className="bg-brand-soft text-brand-darker">Accueil</Badge>}
      {!c.is_active && <Badge>Masquée</Badge>}
      <span className="text-muted text-[13px]">#{c.position}</span>
    </button>
  );

  return (
    <>
      <PageHeader
        title="Catégories"
        subtitle="Elles forment le menu « Toutes les catégories ». Cliquez sur une ligne pour la modifier."
      >
        <Button
          size="sm"
          onClick={() => {
            setFormError('');
            setForm(blank());
          }}
        >
          <Plus className="size-4" /> Nouvelle catégorie
        </Button>
      </PageHeader>
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton />
      ) : roots.length === 0 ? (
        <Empty>Aucune catégorie.</Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {roots.map((r) => (
            <div key={r.id} className="border-line rounded-[14px] border bg-white p-2">
              {line(r)}
              {children(r.id).map((c) => line(c, true))}
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setForm(blank(r.id));
                }}
                className="text-brand-dark flex min-h-11 items-center gap-2 pl-11 text-sm font-semibold"
              >
                <Plus className="size-4" /> Sous-catégorie
              </button>
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(form)}
        title={form?.id ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
        onClose={() => setForm(null)}
        footer={
          <>
            {form?.id && (
              <Button variant="ghost" className="mr-auto text-red-700" onClick={remove}>
                Supprimer
              </Button>
            )}
            <Button variant="outline" onClick={() => setForm(null)}>
              Annuler
            </Button>
            <Button onClick={save} disabled={busy}>
              Enregistrer
            </Button>
          </>
        }
      >
        {form && (
          <div className="flex flex-col gap-4">
            {formError && <Alert>{formError}</Alert>}
            <TextInput
              id="c-name"
              label="Nom"
              required
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="c-parent">Catégorie parente</Label>
              <select
                id="c-parent"
                value={form.parent_id ?? ''}
                onChange={(e) => set('parent_id', e.target.value || null)}
                className={inputClass}
              >
                <option value="">Aucune (catégorie principale)</option>
                {roots
                  .filter((r) => r.id !== form.id)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </div>
            <TextInput
              id="c-slug"
              label="Adresse"
              hint="Laissez vide : créée à partir du nom"
              value={form.slug}
              onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
            />
            {!form.parent_id && (
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Icône du menu</span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Icône">
                  {ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      role="radio"
                      aria-checked={form.icon === ic}
                      aria-label={ic}
                      onClick={() => set('icon', ic)}
                      className={cn(
                        'flex size-11 items-center justify-center rounded-lg border',
                        form.icon === ic ? 'border-ink bg-ink text-white' : 'border-line',
                      )}
                    >
                      <CategoryIcon name={ic} className="size-5" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            <TextArea
              id="c-desc"
              label="Description"
              hint="Affichée en haut de la page de la catégorie"
              rows={3}
              value={form.description ?? ''}
              onChange={(e) => set('description', e.target.value)}
            />
            <MediaInput
              id="c-img"
              label="Image de la tuile (accueil)"
              purpose="category"
              value={form.image_url}
              onChange={(u) => set('image_url', u)}
              aspect="aspect-square max-w-[200px]"
            />
            <MediaInput
              id="c-banner"
              label="Bannière de la page"
              hint="Image ou vidéo large (facultatif)"
              purpose="category"
              accept="image/webp,image/jpeg,image/png,image/avif"
              value={form.banner_url}
              onChange={(u) => set('banner_url', u)}
              aspect="aspect-[4/1]"
            />
            <TextInput
              id="c-pos"
              label="Ordre"
              hint="Plus petit = plus haut dans le menu"
              inputMode="numeric"
              value={form.position}
              onChange={(e) => set('position', e.target.value)}
            />
            <Toggle
              label="Afficher sur l’accueil"
              checked={form.show_in_home}
              onChange={(v) => set('show_in_home', v)}
            />
            <Toggle
              label="Visible sur le site"
              checked={form.is_active}
              onChange={(v) => set('is_active', v)}
            />
          </div>
        )}
      </Drawer>
    </>
  );
}
