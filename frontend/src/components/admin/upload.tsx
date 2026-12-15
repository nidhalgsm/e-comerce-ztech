'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Link2, Loader2, Trash2 } from 'lucide-react';
import { API_URL, ApiError } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { errorText, useAdmin } from './use-admin';
import { inputClass } from './ui';

export type Purpose = 'product' | 'slide' | 'banner' | 'category' | 'brand';

export const IMAGE_ACCEPT = 'image/webp,image/jpeg,image/png,image/avif,image/gif,image/svg+xml';
const MAX_IMAGE_MB = 15;

const messageOf = (e: unknown) =>
  e instanceof ApiError ? e.message : e instanceof Error ? e.message : errorText(e);

/**
 * Envoi depuis l’ordinateur.
 * - Image : envoyée à l’API, qui la compresse (WebP, taille adaptée) avant de la stocker.
 * - Vidéo (slider) : envoyée telle quelle à Supabase Storage avec une URL signée par l’API.
 */
export function useUpload() {
  const { call, token } = useAdmin();
  return async (file: File, purpose: Purpose) => {
    if (file.type.startsWith('video/')) {
      const s = await call<{ bucket: string; path: string; token: string; publicUrl: string }>(
        '/uploads/sign',
        {
          method: 'POST',
          body: { purpose, filename: file.name, contentType: file.type, size: file.size },
        },
      );
      const { error } = await supabase().storage.from(s.bucket).uploadToSignedUrl(s.path, s.token, file, {
        contentType: file.type,
      });
      if (error) throw new Error(`Envoi impossible : ${error.message}`);
      return s.publicUrl;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024)
      throw new Error(`Image trop lourde (maximum ${MAX_IMAGE_MB} Mo)`);
    const qs = new URLSearchParams({ purpose, name: file.name });
    const res = await fetch(`${API_URL}/admin/media/upload?${qs}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, data.error ?? 'Envoi impossible');
    return data.url as string;
  };
}

/** Import depuis un lien web : l’API télécharge l’image, la compresse et la garde chez nous (le lien d’origine peut disparaître). */
export function useImportFromUrl() {
  const { call } = useAdmin();
  return async (url: string, purpose: Purpose) =>
    (await call<{ url: string }>('/media/import', { method: 'POST', body: { url: url.trim(), purpose } }))
      .url;
}

export const isVideo = (url: string | null | undefined) => Boolean(url && /\.(mp4|webm)(\?|$)/i.test(url));

/** Champ « coller un lien d’image » réutilisable (photo produit, slide, bannière, catégorie, marque). */
export function LinkImport({
  id,
  purpose,
  onImported,
  multiple,
}: {
  id: string;
  purpose: Purpose;
  onImported: (url: string) => void | Promise<void>;
  multiple?: boolean;
}) {
  const importUrl = useImportFromUrl();
  const { toast } = useAdmin();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    // Plusieurs liens possibles (un par ligne ou séparés par des espaces) ; un lien data:image reste entier
    const links = value.trim().startsWith('data:') ? [value.trim()] : value.split(/\s+/).filter(Boolean);
    if (!links.length) return;
    setBusy(true);
    let ok = 0;
    for (const link of multiple ? links : links.slice(0, 1)) {
      try {
        await onImported(await importUrl(link, purpose));
        ok++;
      } catch (e) {
        toast(messageOf(e), 'error');
      }
    }
    setBusy(false);
    if (ok) {
      setValue('');
      toast(ok > 1 ? `${ok} images importées et optimisées` : 'Image importée et optimisée');
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium">
        <Link2 className="size-4" /> {multiple ? 'Ou ajoutez depuis des liens' : 'Ou depuis un lien web'}
      </label>
      <div className="flex items-start gap-2">
        {multiple ? (
          <textarea
            id={id}
            rows={2}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://… (clic droit sur l’image › Copier l’adresse de l’image)"
            className={cn(inputClass, 'h-auto min-h-11 min-w-0 flex-1 py-2.5 text-sm')}
            disabled={busy}
          />
        ) : (
          <input
            id={id}
            type="text"
            inputMode="url"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="https://… (clic droit sur l’image › Copier l’adresse de l’image)"
            className={cn(inputClass, 'h-11 min-w-0 flex-1 text-sm')}
            disabled={busy}
          />
        )}
        <button
          type="button"
          onClick={submit}
          disabled={busy || !value.trim()}
          className="bg-ink flex h-11 shrink-0 items-center gap-2 rounded-[10px] px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy && <Loader2 className="size-4 animate-spin" />}
          {busy ? 'Import…' : 'Importer'}
        </button>
      </div>
      {multiple && (
        <span className="text-muted text-[13px]">Vous pouvez coller plusieurs liens, un par ligne.</span>
      )}
    </div>
  );
}

/** Aperçu + « Choisir un fichier » + import par lien, pour une image (ou vidéo) unique. */
export function MediaInput({
  id,
  label,
  hint,
  value,
  onChange,
  purpose,
  accept = IMAGE_ACCEPT,
  aspect = 'aspect-[16/9]',
}: {
  id: string;
  label: string;
  hint?: string;
  value: string | null;
  onChange: (url: string | null, file?: File) => void;
  purpose: Purpose;
  accept?: string;
  aspect?: string;
}) {
  const upload = useUpload();
  const { toast } = useAdmin();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await upload(file, purpose), file);
    } catch (e) {
      toast(messageOf(e), 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium" id={`${id}-label`}>
        {label}
      </span>
      {hint && <span className="text-muted -mt-1 text-[13px]">{hint}</span>}
      <div className={cn('border-line bg-surface relative overflow-hidden rounded-xl border', aspect)}>
        {value ? (
          isVideo(value) ? (
            <video src={value} muted playsInline controls className="size-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="size-full object-contain" />
          )
        ) : (
          <div className="text-muted flex size-full items-center justify-center text-sm">Aucun fichier</div>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <Loader2 className="size-6 animate-spin" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          ref={input}
          id={id}
          type="file"
          accept={accept}
          className="sr-only"
          aria-labelledby={`${id}-label`}
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="border-line hover:border-ink flex h-10 items-center gap-2 rounded-[10px] border bg-white px-3.5 text-sm font-semibold"
        >
          <ImagePlus className="size-4" /> {value ? 'Remplacer' : 'Choisir un fichier'}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="hover:bg-surface flex h-10 items-center gap-2 rounded-[10px] px-3 text-sm text-[#555]"
          >
            <Trash2 className="size-4" /> Retirer
          </button>
        )}
      </div>
      <div className="mt-1">
        <LinkImport id={`${id}-link`} purpose={purpose} onImported={(url) => onChange(url)} />
      </div>
    </div>
  );
}
