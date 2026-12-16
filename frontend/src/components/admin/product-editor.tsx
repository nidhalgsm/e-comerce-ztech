'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Loader2, Plus, Trash2 } from 'lucide-react';
import { cn, formatDT } from '@/lib/utils';
import { errorText, useAdmin } from './use-admin';
import { PRODUCT_STATUS, categoryOptions, useCatalogLists } from './catalog-data';
import { IMAGE_ACCEPT, LinkImport, useUpload } from './upload';
import { Card, Drawer, Label, TextArea, TextInput, Toggle, inputClass, toNumber } from './ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

export interface Variant {
  id?: string;
  sku: string | null;
  color_name: string | null;
  color_hex: string | null;
  storage_gb: number | null;
  ram_gb: number | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  is_default: boolean;
  is_active: boolean;
  position?: number;
}
export interface Product {
  id: string;
  name: string;
  slug: string;
  brand_id: string | null;
  category_id: string | null;
  short_description: string | null;
  description: string | null;
  specs: Record<string, string>;
  has_5g: boolean;
  status: 'active' | 'arriving' | 'hidden';
  is_new: boolean;
  is_featured: boolean;
  warranty: string | null;
  compatible_with?: string[];
  seo_title: string | null;
  seo_description: string | null;
  images: { id: string; url: string; alt: string | null; position: number }[];
  variants: Variant[];
}

/** Ligne de variante telle qu’elle est saisie (texte libre dans les champs). */
interface Row {
  key: string;
  id?: string;
  sku: string;
  color_name: string;
  color_hex: string;
  storage_gb: string;
  ram_gb: string;
  price: string;
  compare_at_price: string;
  stock: number;
  stockInput: string;
  is_default: boolean;
  is_active: boolean;
  dirty: boolean;
}

const num = (n: number | null | undefined) =>
  n === null || n === undefined ? '' : String(n).replace('.', ',');
const toRow = (v: Variant): Row => ({
  key: v.id ?? crypto.randomUUID(),
  id: v.id,
  sku: v.sku ?? '',
  color_name: v.color_name ?? '',
  color_hex: v.color_hex ?? '',
  storage_gb: num(v.storage_gb),
  ram_gb: num(v.ram_gb),
  price: num(v.price),
  compare_at_price: num(v.compare_at_price),
  stock: v.stock,
  stockInput: String(v.stock),
  is_default: v.is_default,
  is_active: v.is_active,
  dirty: false,
});
const emptyRow = (isDefault: boolean): Row => ({
  key: crypto.randomUUID(),
  sku: '',
  color_name: '',
  color_hex: '#2f2f2f',
  storage_gb: '',
  ram_gb: '',
  price: '',
  compare_at_price: '',
  stock: 0,
  stockInput: '0',
  is_default: isDefault,
  is_active: true,
  dirty: true,
});

const SPEC_SUGGESTIONS = [
  'Écran',
  'Processeur',
  'Appareil photo',
  'Batterie',
  'Charge rapide',
  'Système',
  'SIM',
  'Dimensions',
  'Poids',
];

export function ProductEditor({ product }: { product?: Product }) {
  const router = useRouter();
  const { call, toast } = useAdmin();
  const upload = useUpload();
  const { categories, brands } = useCatalogLists();
  const isNew = !product;

  const [info, setInfo] = useState({
    name: product?.name ?? '',
    slug: product?.slug ?? '',
    brand_id: product?.brand_id ?? '',
    category_id: product?.category_id ?? '',
    short_description: product?.short_description ?? '',
    description: product?.description ?? '',
    warranty: product?.warranty ?? '1 an',
    compatible_with: (product?.compatible_with ?? []).join(', '),
    has_5g: product?.has_5g ?? false,
    is_new: product?.is_new ?? false,
    is_featured: product?.is_featured ?? false,
    status: product?.status ?? 'active',
    seo_title: product?.seo_title ?? '',
    seo_description: product?.seo_description ?? '',
  });
  const [specs, setSpecs] = useState<{ key: string; k: string; v: string }[]>(
    Object.entries(product?.specs ?? {}).map(([k, v]) => ({ key: crypto.randomUUID(), k, v })),
  );
  const [images, setImages] = useState<{ id?: string; url: string }[]>(product?.images ?? []);
  const [rows, setRows] = useState<Row[]>(
    product?.variants.length ? product.variants.map(toRow) : [emptyRow(true)],
  );
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [stockFor, setStockFor] = useState<Row | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const setI = <K extends keyof typeof info>(k: K, v: (typeof info)[K]) => setInfo((s) => ({ ...s, [k]: v }));
  const setRow = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch, dirty: true } : r)));
  const setDefault = (key: string) =>
    setRows((rs) =>
      rs.map((r) =>
        r.is_default !== (r.key === key) ? { ...r, is_default: r.key === key, dirty: true } : r,
      ),
    );

  // ---------- Photos ----------
  /** Ajoute une image déjà stockée (envoyée ou importée) à la liste du produit. */
  const addImageUrl = async (url: string) => {
    if (isNew) return setImages((im) => [...im, { url }]);
    const img = await call<{ id: string; url: string }>(`/products/${product.id}/images`, {
      method: 'POST',
      body: { url, alt: info.name },
    });
    setImages((im) => [...im, img]);
  };

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files];
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        await addImageUrl(await upload(file, 'product'));
      } catch (e) {
        toast(e instanceof Error && !('status' in e) ? e.message : errorText(e), 'error');
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileInput.current) fileInput.current.value = '';
  };
  const moveImage = async (i: number, dir: -1 | 1) => {
    const next = [...images];
    const j = i + dir;
    [next[i], next[j]] = [next[j]!, next[i]!];
    setImages(next);
    if (!isNew) {
      await call(`/products/${product.id}/images/order`, {
        method: 'PUT',
        body: { ids: next.map((im) => im.id) },
      }).catch((e) => toast(errorText(e), 'error'));
    }
  };
  const removeImage = async (i: number) => {
    const im = images[i]!;
    if (!window.confirm('Supprimer cette photo ?')) return;
    try {
      if (im.id) await call(`/images/${im.id}`, { method: 'DELETE' });
      else await call('/uploads', { method: 'DELETE', body: { url: im.url } });
      setImages((list) => list.filter((_, k) => k !== i));
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  // ---------- Enregistrement ----------
  const variantPayload = (r: Row, i: number) => {
    const price = toNumber(r.price);
    if (price === null) throw new Error(`Variante ${i + 1} : prix obligatoire`);
    const compare = toNumber(r.compare_at_price);
    if (compare !== null && compare <= price)
      throw new Error(`Variante ${i + 1} : l’ancien prix doit être plus élevé que le prix`);
    return {
      sku: r.sku.trim() || null,
      color_name: r.color_name.trim() || null,
      color_hex: r.color_name.trim() && /^#[0-9a-f]{6}$/i.test(r.color_hex) ? r.color_hex : null,
      storage_gb: toNumber(r.storage_gb),
      ram_gb: toNumber(r.ram_gb),
      price,
      compare_at_price: compare,
      is_default: r.is_default,
      is_active: r.is_active,
      position: i,
    };
  };

  const save = async () => {
    setError('');
    if (info.name.trim().length < 2) return setError('Le nom du produit est obligatoire');
    if (!rows.length) return setError('Ajoutez au moins une variante avec un prix');
    let variants;
    try {
      variants = rows.map(variantPayload);
    } catch (e) {
      return setError((e as Error).message);
    }
    const body = {
      name: info.name.trim(),
      ...(info.slug.trim() ? { slug: info.slug.trim() } : {}),
      brand_id: info.brand_id || null,
      category_id: info.category_id || null,
      short_description: info.short_description.trim() || null,
      description: info.description.trim() || null,
      warranty: info.warranty.trim() || null,
      compatible_with: [
        ...new Set(
          info.compatible_with
            .split(/[,|\n]/)
            .map((s) => s.trim())
            .filter((s) => s.length >= 2),
        ),
      ],
      has_5g: info.has_5g,
      is_new: info.is_new,
      is_featured: info.is_featured,
      status: info.status,
      seo_title: info.seo_title.trim() || null,
      seo_description: info.seo_description.trim() || null,
      specs: Object.fromEntries(
        specs.filter((s) => s.k.trim() && s.v.trim()).map((s) => [s.k.trim(), s.v.trim()]),
      ),
    };
    setSaving(true);
    try {
      if (isNew) {
        const created = await call<Product>('/products', {
          method: 'POST',
          body: {
            ...body,
            variants: variants.map((v, i) => ({
              ...v,
              stock: Math.max(0, Math.trunc(Number(rows[i]!.stockInput) || 0)),
            })),
            images: images.map((im) => ({ url: im.url, alt: info.name.trim() })),
          },
        });
        toast('Produit créé');
        router.replace(`/admin/produits/${created.id}`);
        return;
      }
      await call(`/products/${product.id}`, { method: 'PATCH', body });
      // D’abord retirer « par défaut » des anciennes, puis enregistrer les autres
      const ordered = rows
        .map((r, i) => ({ r, v: variants[i]! }))
        .sort((a, b) => Number(a.v.is_default) - Number(b.v.is_default));
      const updated = new Map<string, Variant>();
      for (const { r, v } of ordered) {
        if (r.id && r.dirty)
          updated.set(r.key, await call<Variant>(`/variants/${r.id}`, { method: 'PATCH', body: v }));
        if (!r.id) {
          updated.set(
            r.key,
            await call<Variant>(`/products/${product.id}/variants`, {
              method: 'POST',
              body: { ...v, stock: Math.max(0, Math.trunc(Number(r.stockInput) || 0)) },
            }),
          );
        }
      }
      setRows((rs) =>
        rs.map((r) =>
          updated.has(r.key) ? { ...toRow(updated.get(r.key)!), key: r.key } : { ...r, dirty: false },
        ),
      );
      toast('Modifications enregistrées');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const removeRow = async (r: Row) => {
    if (rows.length === 1) return toast('Un produit garde au moins une variante', 'error');
    if (r.id) {
      if (!window.confirm('Supprimer cette variante ?')) return;
      try {
        const res = await call<{ deactivated?: boolean; message?: string } | undefined>(`/variants/${r.id}`, {
          method: 'DELETE',
        });
        if (res?.deactivated) {
          setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, is_active: false } : x)));
          return toast(res.message ?? 'Variante désactivée');
        }
      } catch (e) {
        return toast(errorText(e), 'error');
      }
    }
    setRows((rs) => {
      const next = rs.filter((x) => x.key !== r.key);
      if (r.is_default && next[0]) next[0] = { ...next[0], is_default: true, dirty: true };
      return next;
    });
  };

  const removeProduct = async () => {
    if (!product || !window.confirm(`Supprimer « ${product.name} » ? Cette action est définitive.`)) return;
    try {
      const res = await call<{ hidden?: boolean; message?: string } | undefined>(`/products/${product.id}`, {
        method: 'DELETE',
      });
      toast(res?.message ?? 'Produit supprimé');
      router.replace('/admin/produits');
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card title="Informations">
            <div className="flex flex-col gap-4">
              <TextInput
                id="p-name"
                label="Nom du produit"
                required
                value={info.name}
                onChange={(e) => setI('name', e.target.value)}
                placeholder="Ex. Galaxy A56 5G"
              />
              <TextInput
                id="p-short"
                label="Résumé"
                hint="Une ligne affichée sous le nom (300 caractères max.)"
                maxLength={300}
                value={info.short_description}
                onChange={(e) => setI('short_description', e.target.value)}
              />
              <TextArea
                id="p-desc"
                label="Description"
                hint="Paragraphes séparés par une ligne vide ; « - » en début de ligne pour une liste ; **gras**."
                rows={8}
                value={info.description}
                onChange={(e) => setI('description', e.target.value)}
              />
            </div>
          </Card>

          <Card
            title="Photos"
            actions={<span className="text-muted text-[13px]">La 1re photo est la photo principale</span>}
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {images.map((im, i) => (
                <div
                  key={im.id ?? im.url}
                  className="group border-line bg-surface relative flex flex-col overflow-hidden rounded-xl border"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.url} alt="" className="aspect-square w-full object-contain p-2" />
                  {i === 0 && (
                    <span className="bg-ink absolute top-2 left-2 rounded-md px-1.5 py-0.5 text-[11px] font-bold text-white">
                      Principale
                    </span>
                  )}
                  <div className="border-line flex justify-between border-t bg-white">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => moveImage(i, -1)}
                      aria-label="Déplacer avant"
                      className="flex size-10 items-center justify-center disabled:opacity-30"
                    >
                      <ArrowUp className="size-4 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      aria-label="Supprimer la photo"
                      className="flex size-10 items-center justify-center text-red-700"
                    >
                      <Trash2 className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={i === images.length - 1}
                      onClick={() => moveImage(i, 1)}
                      aria-label="Déplacer après"
                      className="flex size-10 items-center justify-center disabled:opacity-30"
                    >
                      <ArrowDown className="size-4 -rotate-90" />
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="hover:border-ink flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#d4d4d8] text-sm font-semibold text-[#555]"
              >
                {uploading ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
                {uploading ? `Envoi… (${uploading})` : 'Ajouter des photos'}
              </button>
            </div>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={IMAGE_ACCEPT}
              className="sr-only"
              aria-label="Ajouter des photos"
              onChange={(e) => addFiles(e.target.files)}
            />
            <div className="mt-4">
              <LinkImport id="p-img-link" purpose="product" multiple onImported={addImageUrl} />
            </div>
            <p className="text-muted mt-3 text-[13px]">
              Les photos sont compressées automatiquement (WebP, 1200 px maximum) : une photo de 5 Mo devient
              environ 150 Ko. Fond blanc ou transparent conseillé.
            </p>
          </Card>

          <Card
            title="Variantes, prix et stock"
            actions={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRows((rs) => [...rs, emptyRow(rs.length === 0)])}
              >
                <Plus className="size-4" /> Ajouter une variante
              </Button>
            }
          >
            <p className="text-muted mb-4 text-[13px]">
              Une ligne par combinaison vendue (ex. Noir 8 Go / 256 Go). Laissez couleur ou mémoire vides pour
              un accessoire.
              {!isNew && ' Le stock se modifie avec « Ajuster » pour garder l’historique.'}
            </p>
            <div className="flex flex-col gap-3">
              {rows.map((r, i) => (
                <fieldset
                  key={r.key}
                  className={cn(
                    'rounded-xl border p-4',
                    r.is_active ? 'border-line' : 'border-dashed border-[#d4d4d8] bg-[#fafafa]',
                  )}
                >
                  <legend className="px-1 text-sm font-semibold">
                    Variante {i + 1}
                    {!r.is_active && <span className="text-muted font-normal"> · désactivée</span>}
                  </legend>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="col-span-2 flex flex-col gap-1.5">
                      <Label htmlFor={`v-color-${r.key}`}>Couleur</Label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          aria-label="Teinte de la couleur"
                          value={/^#[0-9a-f]{6}$/i.test(r.color_hex) ? r.color_hex : '#2f2f2f'}
                          onChange={(e) => setRow(r.key, { color_hex: e.target.value })}
                          className="h-12 w-12 shrink-0 cursor-pointer rounded-[10px] border border-[#d4d4d8] bg-white p-1"
                        />
                        <input
                          id={`v-color-${r.key}`}
                          value={r.color_name}
                          onChange={(e) => setRow(r.key, { color_name: e.target.value })}
                          placeholder="Ex. Noir"
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <TextInput
                      id={`v-ram-${r.key}`}
                      label="RAM (Go)"
                      inputMode="numeric"
                      value={r.ram_gb}
                      onChange={(e) => setRow(r.key, { ram_gb: e.target.value })}
                    />
                    <TextInput
                      id={`v-sto-${r.key}`}
                      label="Stockage (Go)"
                      inputMode="numeric"
                      value={r.storage_gb}
                      onChange={(e) => setRow(r.key, { storage_gb: e.target.value })}
                    />
                    <TextInput
                      id={`v-price-${r.key}`}
                      label="Prix (DT)"
                      required
                      inputMode="decimal"
                      value={r.price}
                      onChange={(e) => setRow(r.key, { price: e.target.value })}
                    />
                    <TextInput
                      id={`v-cmp-${r.key}`}
                      label="Ancien prix"
                      hint="Barré si promo"
                      inputMode="decimal"
                      value={r.compare_at_price}
                      onChange={(e) => setRow(r.key, { compare_at_price: e.target.value })}
                    />
                    {r.id ? (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-sm font-medium">Stock</span>
                        <div className="flex h-12 items-center gap-2">
                          <span className={cn('min-w-8 text-lg font-bold', r.stock === 0 && 'text-red-700')}>
                            {r.stock}
                          </span>
                          <Button size="sm" variant="outline" onClick={() => setStockFor(r)}>
                            Ajuster
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <TextInput
                        id={`v-stock-${r.key}`}
                        label="Stock initial"
                        inputMode="numeric"
                        value={r.stockInput}
                        onChange={(e) => setRow(r.key, { stockInput: e.target.value })}
                      />
                    )}
                    <TextInput
                      id={`v-sku-${r.key}`}
                      label="Référence (SKU)"
                      value={r.sku}
                      onChange={(e) => setRow(r.key, { sku: e.target.value })}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
                    <label className="flex min-h-10 items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="default-variant"
                        checked={r.is_default}
                        onChange={() => setDefault(r.key)}
                        className="accent-brand-dark size-[18px]"
                      />
                      Affichée par défaut
                    </label>
                    <Toggle
                      label="En vente"
                      checked={r.is_active}
                      onChange={(v) => setRow(r.key, { is_active: v })}
                    />
                    {toNumber(r.price) !== null && (
                      <span className="text-muted text-sm">{formatDT(toNumber(r.price))}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeRow(r)}
                      className="ml-auto flex min-h-10 items-center gap-1.5 text-sm text-red-700"
                    >
                      <Trash2 className="size-4" /> Supprimer
                    </button>
                  </div>
                </fieldset>
              ))}
            </div>
          </Card>

          <Card
            title="Caractéristiques techniques"
            actions={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setSpecs((s) => [...s, { key: crypto.randomUUID(), k: '', v: '' }])}
              >
                <Plus className="size-4" /> Ajouter
              </Button>
            }
          >
            {specs.length === 0 && (
              <div className="flex flex-wrap gap-2">
                <span className="text-muted w-full text-sm">
                  Ajoutez les lignes de la fiche technique, par exemple :
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="border-line border"
                  onClick={() =>
                    setSpecs(SPEC_SUGGESTIONS.map((k) => ({ key: crypto.randomUUID(), k, v: '' })))
                  }
                >
                  Utiliser le modèle smartphone
                </Button>
              </div>
            )}
            <datalist id="spec-names">
              {SPEC_SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <div className="flex flex-col gap-2">
              {specs.map((s, i) => (
                <div key={s.key} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2">
                  <input
                    aria-label={`Caractéristique ${i + 1}`}
                    list="spec-names"
                    value={s.k}
                    onChange={(e) =>
                      setSpecs((l) => l.map((x) => (x.key === s.key ? { ...x, k: e.target.value } : x)))
                    }
                    placeholder="Ex. Écran"
                    className={inputClass}
                  />
                  <input
                    aria-label={`Valeur ${i + 1}`}
                    value={s.v}
                    onChange={(e) =>
                      setSpecs((l) => l.map((x) => (x.key === s.key ? { ...x, v: e.target.value } : x)))
                    }
                    placeholder='Ex. 6,7" AMOLED 120 Hz'
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setSpecs((l) => l.filter((x) => x.key !== s.key))}
                    aria-label="Retirer la ligne"
                    className="hover:bg-surface flex size-12 items-center justify-center rounded-[10px] text-red-700"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card title="Visibilité">
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Statut">
              {(Object.keys(PRODUCT_STATUS) as (keyof typeof PRODUCT_STATUS)[]).map((k) => (
                <label
                  key={k}
                  className={cn(
                    'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5',
                    info.status === k ? 'border-ink' : 'border-line',
                  )}
                >
                  <input
                    type="radio"
                    name="status"
                    checked={info.status === k}
                    onChange={() => setI('status', k)}
                    className="accent-brand-dark size-[18px]"
                  />
                  <span className="flex flex-col text-sm">
                    <span className="font-semibold">{PRODUCT_STATUS[k].label}</span>
                    <span className="text-muted text-[13px]">
                      {k === 'active'
                        ? 'Visible et commandable'
                        : k === 'arriving'
                          ? 'Visible, commande selon le paramètre précommande'
                          : 'Invisible sur le site'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-3 flex flex-col">
              <Toggle label="Badge « Nouveau »" checked={info.is_new} onChange={(v) => setI('is_new', v)} />
              <Toggle
                label="Mettre en avant sur l’accueil"
                checked={info.is_featured}
                onChange={(v) => setI('is_featured', v)}
              />
              <Toggle label="Compatible 5G" checked={info.has_5g} onChange={(v) => setI('has_5g', v)} />
            </div>
          </Card>

          <Card title="Classement">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="p-cat">Catégorie</Label>
                <select
                  id="p-cat"
                  value={info.category_id}
                  onChange={(e) => setI('category_id', e.target.value)}
                  className={inputClass}
                >
                  <option value="">Aucune</option>
                  {categoryOptions(categories).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="p-brand">Marque</Label>
                <select
                  id="p-brand"
                  value={info.brand_id}
                  onChange={(e) => setI('brand_id', e.target.value)}
                  className={inputClass}
                >
                  <option value="">Aucune</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <TextInput
                id="p-warranty"
                label="Garantie"
                value={info.warranty}
                onChange={(e) => setI('warranty', e.target.value)}
                placeholder="Ex. 1 an"
              />
            </div>
            <TextInput
              id="p-compat"
              className="mt-4"
              label="Compatible avec (accessoires)"
              hint="Modèles séparés par des virgules. L’accessoire s’affiche sur la fiche de ces téléphones et dans le panier."
              placeholder="Ex. Galaxy A56, Galaxy A36"
              value={info.compatible_with}
              onChange={(e) => setI('compatible_with', e.target.value)}
            />
          </Card>

          <Card title="Référencement (Google)">
            <div className="flex flex-col gap-4">
              <TextInput
                id="p-slug"
                label="Adresse de la page"
                hint={
                  isNew ? 'Laissez vide : créée à partir du nom' : 'Changer l’adresse casse les anciens liens'
                }
                value={info.slug}
                onChange={(e) => setI('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                placeholder="galaxy-a56-5g"
              />
              <TextInput
                id="p-seo-t"
                label="Titre Google"
                hint="70 caractères max."
                maxLength={70}
                value={info.seo_title}
                onChange={(e) => setI('seo_title', e.target.value)}
              />
              <TextArea
                id="p-seo-d"
                label="Description Google"
                hint="170 caractères max."
                rows={3}
                maxLength={170}
                value={info.seo_description}
                onChange={(e) => setI('seo_description', e.target.value)}
              />
            </div>
          </Card>

          {product && (
            <Card title="Actions">
              <div className="flex flex-col items-start gap-2">
                <a
                  href={`/produit/${product.slug}`}
                  target="_blank"
                  rel="noopener"
                  className="text-brand-dark flex min-h-10 items-center gap-2 text-sm font-semibold"
                >
                  <ExternalLink className="size-4" /> Voir sur le site
                </a>
                <button
                  type="button"
                  onClick={removeProduct}
                  className="flex min-h-10 items-center gap-2 text-sm font-semibold text-red-700"
                >
                  <Trash2 className="size-4" /> Supprimer le produit
                </button>
              </div>
            </Card>
          )}
        </div>
      </div>

      <div className="border-line fixed inset-x-0 bottom-0 z-20 border-t bg-white/95 backdrop-blur lg:left-[260px]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-end gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {error && (
            <div className="mr-auto">
              <Alert>{error}</Alert>
            </div>
          )}
          <Button variant="outline" onClick={() => router.push('/admin/produits')}>
            Retour
          </Button>
          <Button onClick={save} disabled={saving || uploading > 0}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {isNew ? 'Créer le produit' : 'Enregistrer'}
          </Button>
        </div>
      </div>

      <StockDrawer
        row={stockFor}
        onClose={() => setStockFor(null)}
        onDone={(stock) => {
          setRows((rs) =>
            rs.map((r) => (r.key === stockFor?.key ? { ...r, stock, stockInput: String(stock) } : r)),
          );
          setStockFor(null);
        }}
      />
    </div>
  );
}

function StockDrawer({
  row,
  onClose,
  onDone,
}: {
  row: Row | null;
  onClose: () => void;
  onDone: (stock: number) => void;
}) {
  const { call, toast } = useAdmin();
  const [mode, setMode] = useState<'add' | 'remove'>('add');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState<'reassort' | 'correction' | 'retour'>('reassort');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Math.trunc(Number(qty) || 0);

  const submit = async () => {
    if (!row?.id || n <= 0) return;
    setBusy(true);
    try {
      const { stock } = await call<{ stock: number }>(`/variants/${row.id}/stock`, {
        method: 'POST',
        body: {
          quantity: mode === 'add' ? n : -n,
          reason: mode === 'remove' && reason === 'reassort' ? 'correction' : reason,
          note: note.trim() || undefined,
        },
      });
      toast(`Stock mis à jour : ${stock}`);
      setQty('');
      setNote('');
      onDone(stock);
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const label = row
    ? [row.color_name, row.ram_gb && `${row.ram_gb} Go`, row.storage_gb && `${row.storage_gb} Go`]
        .filter(Boolean)
        .join(' · ')
    : '';
  return (
    <Drawer
      open={Boolean(row)}
      title="Ajuster le stock"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={busy || n <= 0}>
            Valider
          </Button>
        </>
      }
    >
      {row && (
        <div className="flex flex-col gap-5">
          <p className="text-[15px]">
            {label || 'Variante'} · stock actuel <strong>{row.stock}</strong>
          </p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type de mouvement">
            {(
              [
                ['add', 'Entrée (+)'],
                ['remove', 'Sortie (−)'],
              ] as const
            ).map(([v, l]) => (
              <label
                key={v}
                className={cn(
                  'flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-semibold',
                  mode === v ? 'border-ink bg-ink text-white' : 'border-line',
                )}
              >
                <input
                  type="radio"
                  name="mode"
                  className="sr-only"
                  checked={mode === v}
                  onChange={() => setMode(v)}
                />
                {l}
              </label>
            ))}
          </div>
          <TextInput
            id="st-qty"
            label="Quantité"
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))}
            required
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="st-reason">Motif</Label>
            <select
              id="st-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as typeof reason)}
              className={inputClass}
            >
              {mode === 'add' && <option value="reassort">Réassort (arrivage fournisseur)</option>}
              <option value="correction">Correction d’inventaire</option>
              <option value="retour">Retour client</option>
            </select>
          </div>
          <TextInput
            id="st-note"
            label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex. facture fournisseur n° 123"
          />
          {n > 0 && (
            <p className="bg-surface rounded-lg p-3 text-sm">
              Nouveau stock : <strong>{Math.max(0, row.stock + (mode === 'add' ? n : -n))}</strong>
              {mode === 'remove' && n > row.stock && (
                <span className="block text-red-700">Impossible : le stock deviendrait négatif.</span>
              )}
            </p>
          )}
        </div>
      )}
    </Drawer>
  );
}
