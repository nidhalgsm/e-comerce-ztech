'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { errorText, useAdmin } from './use-admin';

export type Purpose = 'product' | 'slide' | 'banner' | 'category' | 'brand';

/** Envoie un fichier directement à Supabase Storage avec une URL signée par l’API ; renvoie l’URL publique. */
export function useUpload() {
  const { call } = useAdmin();
  return async (file: File, purpose: Purpose) => {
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
  };
}

export const isVideo = (url: string | null | undefined) => Boolean(url && /\.(mp4|webm)(\?|$)/i.test(url));

/** Aperçu + bouton « Choisir un fichier » pour une image (ou vidéo) unique. */
export function MediaInput({
  id,
  label,
  hint,
  value,
  onChange,
  purpose,
  accept = 'image/webp,image/jpeg,image/png,image/avif',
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
      toast(e instanceof Error && !('status' in e) ? e.message : errorText(e), 'error');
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
    </div>
  );
}
