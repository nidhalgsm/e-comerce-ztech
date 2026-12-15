import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import sharp, { type Metadata } from 'sharp';
import { Agent, fetch as undiciFetch } from 'undici';
import { db } from './supabase.js';
import { HttpError } from './http.js';

export type Purpose = 'product' | 'slide' | 'banner' | 'category' | 'brand';

/**
 * Taille maximale (côté le plus long, en pixels) et qualité WebP selon l’usage.
 * Une photo de téléphone de 4 Mo devient en général un fichier de 60 à 200 Ko.
 */
const PRESETS: Record<Purpose, { max: number; quality: number }> = {
  product: { max: 1200, quality: 80 },
  slide: { max: 1920, quality: 80 },
  banner: { max: 1400, quality: 80 },
  category: { max: 800, quality: 80 },
  brand: { max: 400, quality: 85 },
};

const MAX_SOURCE_BYTES = 15 * 1024 * 1024; // image d’origine acceptée (avant compression)
const MAX_PIXELS = 50_000_000; // protège la mémoire du serveur contre les images géantes

/** Redimensionne (sans agrandir), corrige l’orientation, retire les métadonnées et convertit en WebP. */
export async function optimizeImage(input: Buffer, purpose: Purpose) {
  const { max, quality } = PRESETS[purpose];
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw new HttpError(
      400,
      'Ce fichier n’est pas une image lisible (formats : JPEG, PNG, WebP, AVIF, GIF, SVG)',
    );
  }
  if (!meta.format) throw new HttpError(400, 'Format d’image non reconnu');

  const out = await sharp(input, {
    limitInputPixels: MAX_PIXELS,
    animated: false,
    density: meta.format === 'svg' ? 300 : undefined,
  })
    .rotate()
    .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
    .webp({ quality, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  return { buffer: out.data, width: out.info.width, height: out.info.height, originalBytes: input.length };
}

/** Enregistre l’image optimisée dans Supabase Storage et renvoie son adresse publique. */
export async function storeImage(buffer: Buffer, purpose: Purpose, name: string) {
  const bucket = purpose === 'product' ? 'products' : 'media';
  const base =
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'image';
  const path = `${purpose}/${new Date().toISOString().slice(0, 7)}/${base}-${crypto.randomUUID().slice(0, 8)}.webp`;
  const { error } = await db.storage.from(bucket).upload(path, buffer, {
    contentType: 'image/webp',
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new HttpError(500, `Stockage indisponible : ${error.message}`);
  return db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// ---------- Import depuis un lien web ----------

/** Refuse les adresses internes (protection SSRF : le serveur ne doit pas aller lire son propre réseau). */
function isPrivateAddress(ip: string) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivateAddress(v.slice(7));
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
  }
  const [a, b] = ip.split('.').map(Number) as [number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

/** La vérification se fait à la connexion même (pas seulement avant), y compris après une redirection. */
const safeAgent = new Agent({
  connect: {
    lookup(hostname, options, callback) {
      lookup(hostname, { all: true })
        .then((addrs) => {
          const ok = addrs.filter((a) => !isPrivateAddress(a.address));
          if (!ok.length || ok.length !== addrs.length) {
            return callback(new HttpError(400, 'Adresse non autorisée'), '', 4);
          }
          if ((options as { all?: boolean }).all) return callback(null, ok as never, 0);
          callback(null, ok[0]!.address, ok[0]!.family);
        })
        .catch(() => callback(new HttpError(400, 'Site introuvable'), '', 4));
    },
  },
  headersTimeout: 15_000,
  bodyTimeout: 15_000,
});

/** Les liens copiés depuis Google Images pointent parfois vers une page Google : on récupère l’image réelle. */
export function unwrapImageUrl(raw: string) {
  const url = new URL(raw.trim());
  if (/(^|\.)google\.[a-z.]+$/.test(url.hostname)) {
    const inner = url.searchParams.get('imgurl') ?? url.searchParams.get('url');
    if (inner) return new URL(inner);
  }
  return url;
}

/** Télécharge une image depuis un lien (http/https ou data:image/…) avec des limites de taille et de temps. */
export async function downloadImage(raw: string): Promise<{ buffer: Buffer; name: string }> {
  const trimmed = raw.trim();

  // « Copier l’adresse de l’image » sur Google donne parfois une image intégrée (data:image/jpeg;base64,…)
  const data = trimmed.match(/^data:image\/[a-z0-9.+-]+;base64,(.+)$/i);
  if (data) {
    const buffer = Buffer.from(data[1]!, 'base64');
    if (buffer.length > MAX_SOURCE_BYTES) throw new HttpError(400, 'Image trop lourde (maximum 15 Mo)');
    return { buffer, name: 'image-web' };
  }

  let url: URL;
  try {
    url = unwrapImageUrl(trimmed);
  } catch {
    throw new HttpError(400, 'Lien invalide');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new HttpError(400, 'Le lien doit commencer par https://');

  // Redirections suivies à la main : chaque étape est vérifiée (adresse IP écrite en clair comprise)
  let res;
  for (let hop = 0; ; hop++) {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (host === 'localhost' || (isIP(host) && isPrivateAddress(host)))
      throw new HttpError(400, 'Adresse non autorisée');
    try {
      res = await undiciFetch(url, {
        dispatcher: safeAgent,
        redirect: 'manual',
        signal: AbortSignal.timeout(20_000),
        headers: {
          // Certains sites refusent les requêtes sans navigateur apparent
          'User-Agent': 'Mozilla/5.0 (compatible; ZTECH-ImageImport/1.0)',
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
        },
      });
    } catch (e) {
      if (e instanceof HttpError) throw e;
      const cause = (e as { cause?: unknown }).cause;
      if (cause instanceof HttpError) throw cause;
      throw new HttpError(400, 'Impossible de télécharger cette image (site injoignable ou trop lent)');
    }
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      if (hop >= 4) throw new HttpError(400, 'Trop de redirections');
      url = new URL(next, url);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new HttpError(400, 'Lien invalide');
      continue;
    }
    break;
  }
  if (!res.ok)
    throw new HttpError(
      400,
      `Le site a refusé l’accès à l’image (code ${res.status}). Essayez une autre image.`,
    );

  const type = res.headers.get('content-type') ?? '';
  if (type && !type.startsWith('image/') && !type.startsWith('application/octet-stream')) {
    throw new HttpError(
      400,
      'Ce lien mène à une page web, pas à une image. Sur Google : clic droit sur l’image › « Copier l’adresse de l’image ».',
    );
  }
  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > MAX_SOURCE_BYTES) throw new HttpError(400, 'Image trop lourde (maximum 15 Mo)');

  // Lecture progressive avec plafond (le site peut mentir sur la taille)
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of res.body as AsyncIterable<Uint8Array>) {
    total += chunk.length;
    if (total > MAX_SOURCE_BYTES) throw new HttpError(400, 'Image trop lourde (maximum 15 Mo)');
    chunks.push(Buffer.from(chunk));
  }
  const name = decodeURIComponent(url.pathname.split('/').pop() || 'image-web');
  return { buffer: Buffer.concat(chunks), name };
}
