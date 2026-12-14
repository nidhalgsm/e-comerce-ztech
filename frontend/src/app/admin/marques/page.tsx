'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import type { AdminBrand } from '@/components/admin/catalog-data';
import { MediaInput } from '@/components/admin/upload';
import { Drawer, Empty, PageHeader, Skeleton, TextInput, Toggle } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

type Form = {
  id?: string;
  name: string;
  slug: string;
  logo_url: string | null;
  position: string;
  is_active: boolean;
};

export default function BrandsPage() {
  const { call, toast } = useAdmin();
  const { data, error, reload } = useAdminData<AdminBrand[]>('/brands');
  const [form, setForm] = useState<Form | null>(null);
  const [formError, setFormError] = useState('');
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => f && { ...f, [k]: v });

  const save = async () => {
    if (!form) return;
    const { id, ...rest } = form;
    try {
      await call(id ? `/brands/${id}` : '/brands', {
        method: id ? 'PATCH' : 'POST',
        body: { ...rest, slug: rest.slug.trim() || undefined, position: Number(rest.position) || 0 },
      });
      toast('Marque enregistrée');
      setForm(null);
      reload();
    } catch (e) {
      setFormError(errorText(e));
    }
  };
  const remove = async () => {
    if (
      !form?.id ||
      !window.confirm(`Supprimer la marque « ${form.name} » ? Ses produits resteront, sans marque.`)
    )
      return;
    try {
      await call(`/brands/${form.id}`, { method: 'DELETE' });
      toast('Marque supprimée');
      setForm(null);
      reload();
    } catch (e) {
      setFormError(errorText(e));
    }
  };

  return (
    <>
      <PageHeader title="Marques" subtitle="Affichées dans le menu, les filtres et la page Marques.">
        <Button
          size="sm"
          onClick={() => {
            setFormError('');
            setForm({
              name: '',
              slug: '',
              logo_url: null,
              position: String(data?.length ?? 0),
              is_active: true,
            });
          }}
        >
          <Plus className="size-4" /> Nouvelle marque
        </Button>
      </PageHeader>
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton />
      ) : data.length === 0 ? (
        <Empty>Aucune marque.</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {data.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setFormError('');
                setForm({ ...b, position: String(b.position) });
              }}
              className={cn(
                'border-line hover:border-ink flex flex-col items-center gap-2 rounded-[14px] border bg-white p-4 text-center',
                !b.is_active && 'opacity-50',
              )}
            >
              <span className="flex h-14 w-full items-center justify-center">
                {b.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.logo_url} alt="" className="max-h-12 max-w-[80%] object-contain" />
                ) : (
                  <span className="font-display text-lg font-bold">{b.name}</span>
                )}
              </span>
              <span className="text-sm font-semibold">{b.name}</span>
              {!b.is_active && <span className="text-muted text-[12px]">Masquée</span>}
            </button>
          ))}
        </div>
      )}
      <Drawer
        open={Boolean(form)}
        title={form?.id ? 'Modifier la marque' : 'Nouvelle marque'}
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
            <Button onClick={save}>Enregistrer</Button>
          </>
        }
      >
        {form && (
          <div className="flex flex-col gap-4">
            {formError && <Alert>{formError}</Alert>}
            <TextInput
              id="b-name"
              label="Nom"
              required
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
            />
            <TextInput
              id="b-slug"
              label="Adresse"
              hint="Laissez vide : créée à partir du nom"
              value={form.slug}
              onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
            />
            <MediaInput
              id="b-logo"
              label="Logo"
              hint="SVG, PNG ou WebP sur fond transparent"
              purpose="brand"
              accept="image/svg+xml,image/png,image/webp"
              value={form.logo_url}
              onChange={(u) => set('logo_url', u)}
              aspect="aspect-[3/1]"
            />
            <TextInput
              id="b-pos"
              label="Ordre"
              inputMode="numeric"
              value={form.position}
              onChange={(e) => set('position', e.target.value)}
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
