'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ImageDown,
  Loader2,
  Upload,
} from 'lucide-react';
import { API_URL, ApiError } from '@/lib/api';
import { cn, formatDT } from '@/lib/utils';
import { errorText, useAdmin } from '@/components/admin/use-admin';
import { Badge, Card, PageHeader, Table, inputClass, td, th } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface Report {
  ok: boolean;
  created?: number;
  summary: {
    products: number;
    variants: number;
    images: number;
    stock: number;
    newBrands: string[];
    replaced: number;
    deleted: number;
  };
  errors: { row: number; message: string }[];
  warnings: { row: number; message: string }[];
  preview?: {
    row: number;
    name: string;
    category: string;
    brand: string | null;
    variants: number;
    priceFrom: number;
    stock: number;
    images: number;
    image: string | null;
    replaces: boolean;
  }[];
}
interface External {
  id: string;
  url: string;
  product: string;
}

export default function ImportPage() {
  const { token, call, toast } = useAdmin();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState<'' | 'check' | 'apply' | 'template'>('');
  const [reset, setReset] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [done, setDone] = useState<Report | null>(null);
  const [error, setError] = useState('');

  // Optimisation des photos externes
  const [external, setExternal] = useState<External[] | null>(null);
  const [progress, setProgress] = useState<{
    done: number;
    failed: { product: string; message: string }[];
    saved: number;
  } | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const stopRef = useRef(false);

  const loadExternal = useCallback(() => {
    call<External[]>('/images/external')
      .then(setExternal)
      .catch(() => setExternal([]));
  }, [call]);
  useEffect(() => loadExternal(), [loadExternal]);

  const downloadTemplate = async () => {
    setBusy('template');
    try {
      const res = await fetch(`${API_URL}/admin/products/import/template`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ztech-modele-produits.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast('Téléchargement impossible', 'error');
    } finally {
      setBusy('');
    }
  };

  const send = async (f: File, apply: boolean, withReset = reset) => {
    const res = await fetch(
      `${API_URL}/admin/products/import?apply=${apply ? 1 : 0}&reset=${withReset ? 1 : 0}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' },
        body: f,
      },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok && !data.summary) throw new ApiError(res.status, data.error ?? 'Import impossible');
    return data as Report;
  };

  const check = async (f: File, withReset = reset) => {
    setFile(f);
    setReport(null);
    setDone(null);
    setError('');
    setBusy('check');
    try {
      setReport(await send(f, false, withReset));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy('');
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const apply = async () => {
    if (!file) return;
    setBusy('apply');
    setError('');
    try {
      const r = await send(file, true);
      if (!r.ok) {
        setReport(r);
        return;
      }
      setDone(r);
      setReport(null);
      setFile(null);
      setReset(false);
      setConfirmText('');
      toast(`${r.created} produits importés`);
      loadExternal();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy('');
    }
  };

  const optimize = async () => {
    if (!external?.length) return;
    stopRef.current = false;
    setOptimizing(true);
    const queue = [...external];
    const state = { done: 0, failed: [] as { product: string; message: string }[], saved: 0 };
    setProgress({ ...state });
    const worker = async () => {
      while (queue.length && !stopRef.current) {
        const img = queue.shift()!;
        try {
          await call(`/images/${img.id}/optimize`, { method: 'POST' });
        } catch (e) {
          state.failed.push({ product: img.product, message: errorText(e) });
        }
        state.done++;
        setProgress({ ...state, failed: [...state.failed] });
      }
    };
    // 2 en parallèle : assez rapide sans surcharger le serveur gratuit
    await Promise.all([worker(), worker()]);
    setOptimizing(false);
    toast(
      state.failed.length
        ? `Photos traitées, ${state.failed.length} en échec (elles gardent leur lien)`
        : 'Toutes les photos sont optimisées',
    );
    loadExternal();
  };

  const canApply = report?.ok && (!reset || confirmText.trim().toUpperCase() === 'SUPPRIMER') && busy === '';

  return (
    <>
      <PageHeader
        back={{ href: '/admin/produits', label: 'Produits' }}
        title="Importer des produits depuis Excel"
        subtitle="Remplissez le modèle, envoyez-le : il est vérifié avant tout enregistrement."
      />

      <div className="flex flex-col gap-6">
        <Card title="1. Télécharger le modèle vide">
          <p className="mb-4 text-[15px] text-[#555]">
            Une ligne par variante (couleur, stockage, RAM). Les catégories et marques du site sont proposées
            en liste déroulante. Les photos se collent sous forme de liens.
          </p>
          <Button variant="outline" onClick={downloadTemplate} disabled={busy === 'template'}>
            {busy === 'template' ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Télécharger le modèle Excel
          </Button>
        </Card>

        <Card title="2. Envoyer le fichier rempli">
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            aria-label="Fichier Excel du catalogue"
            onChange={(e) => e.target.files?.[0] && check(e.target.files[0])}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={busy !== ''}
            className="hover:border-ink flex w-full flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[#d4d4d8] px-6 py-10 text-center"
          >
            {busy === 'check' ? (
              <Loader2 className="size-7 animate-spin" />
            ) : (
              <FileSpreadsheet className="text-success size-7" />
            )}
            <span className="font-semibold">{file ? file.name : 'Choisir le fichier .xlsx'}</span>
            <span className="text-muted text-sm">{busy === 'check' ? 'Vérification…' : '10 Mo maximum'}</span>
          </button>
          {error && (
            <div className="mt-4">
              <Alert>{error}</Alert>
            </div>
          )}

          {report && (
            <div className="mt-6 flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Produits', report.summary.products],
                  ['Variantes', report.summary.variants],
                  ['Photos (liens)', report.summary.images],
                  ['Pièces en stock', report.summary.stock],
                ].map(([l, v]) => (
                  <div key={l} className="bg-surface rounded-xl p-4">
                    <p className="text-muted text-[13px]">{l}</p>
                    <p className="font-display text-2xl font-bold">{v}</p>
                  </div>
                ))}
              </div>
              {report.summary.newBrands.length > 0 && (
                <p className="text-sm">
                  Nouvelles marques créées : <strong>{report.summary.newBrands.join(', ')}</strong>
                </p>
              )}
              {report.summary.replaced > 0 && (
                <p className="text-sm">
                  {report.summary.replaced} produit(s) déjà présent(s) seront remplacés par la version du
                  fichier.
                </p>
              )}

              {report.errors.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="mb-2 flex items-center gap-2 font-semibold text-red-800">
                    <AlertTriangle className="size-5" /> {report.errors.length} erreur(s) à corriger dans le
                    fichier : rien n’a été enregistré
                  </p>
                  <ul className="max-h-60 overflow-y-auto text-sm text-red-900">
                    {report.errors.map((e, i) => (
                      <li key={i}>
                        {e.row > 0 ? `Ligne ${e.row} : ` : ''}
                        {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {report.warnings.length > 0 && (
                <details className="border-line rounded-xl border p-4">
                  <summary className="cursor-pointer text-sm font-semibold">
                    {report.warnings.length} remarque(s) (l’import reste possible)
                  </summary>
                  <ul className="mt-2 max-h-60 overflow-y-auto text-sm text-[#555]">
                    {report.warnings.map((e, i) => (
                      <li key={i}>
                        Ligne {e.row} : {e.message}
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {report.preview && report.preview.length > 0 && (
                <Table minWidth={760}>
                  <thead>
                    <tr>
                      <th scope="col" className={th}>
                        Produit
                      </th>
                      <th scope="col" className={th}>
                        Catégorie
                      </th>
                      <th scope="col" className={th}>
                        Variantes
                      </th>
                      <th scope="col" className={th}>
                        Prix dès
                      </th>
                      <th scope="col" className={th}>
                        Stock
                      </th>
                      <th scope="col" className={th}>
                        Photos
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.preview.map((p) => (
                      <tr key={p.row}>
                        <td className={td}>
                          <span className="flex items-center gap-3">
                            <span className="bg-surface flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg">
                              {p.image && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={p.image}
                                  alt=""
                                  className="size-full object-contain"
                                  loading="lazy"
                                />
                              )}
                            </span>
                            <span>
                              <span className="font-medium">{p.name}</span>
                              {p.brand && <span className="text-muted block text-[13px]">{p.brand}</span>}
                            </span>
                            {p.replaces && <Badge className="bg-[#eef2ff] text-[#3730a3]">Remplace</Badge>}
                          </span>
                        </td>
                        <td className={td}>{p.category}</td>
                        <td className={td}>{p.variants}</td>
                        <td className={`${td} font-semibold whitespace-nowrap`}>{formatDT(p.priceFrom)}</td>
                        <td className={td}>{p.stock}</td>
                        <td className={td}>{p.images}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
              {report.preview && report.summary.products > report.preview.length && (
                <p className="text-muted text-sm">
                  Aperçu des {report.preview.length} premiers produits sur {report.summary.products}.
                </p>
              )}

              <div
                className={cn('rounded-xl border p-4', reset ? 'border-red-300 bg-red-50' : 'border-line')}
              >
                <label className="flex items-start gap-3 text-[15px]">
                  <input
                    type="checkbox"
                    checked={reset}
                    onChange={(e) => {
                      // Le résumé change (produits supprimés / remplacés) : on revérifie le fichier
                      setReset(e.target.checked);
                      if (file) check(file, e.target.checked);
                    }}
                    className="mt-1 size-[18px] accent-red-700"
                  />
                  <span>
                    <strong>Vider le catalogue avant l’import</strong>
                    <span className="block text-sm text-[#555]">
                      Supprime définitivement tous les produits actuels, leurs variantes et leurs photos. Les
                      commandes passées gardent le nom et le prix des articles.
                    </span>
                  </span>
                </label>
                {reset && (
                  <div className="mt-3 flex flex-col gap-1.5">
                    <label htmlFor="confirm-reset" className="text-sm font-medium">
                      Tapez SUPPRIMER pour confirmer ({report.summary.deleted} produit(s) seront supprimés)
                    </label>
                    <input
                      id="confirm-reset"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      className={cn(inputClass, 'max-w-xs')}
                      autoComplete="off"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button onClick={apply} disabled={!canApply}>
                  {busy === 'apply' ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Upload className="size-4" />
                  )}
                  {report.ok
                    ? `Importer ${report.summary.products} produits`
                    : 'Corrigez les erreurs pour importer'}
                </Button>
                <Button variant="outline" onClick={() => fileInput.current?.click()} disabled={busy !== ''}>
                  Choisir un autre fichier
                </Button>
              </div>
            </div>
          )}

          {done && (
            <div className="text-success mt-6 flex items-start gap-3 rounded-xl bg-[#ecfdf3] p-4 text-[15px]">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
              <span>
                <strong>{done.created} produits importés</strong> ({done.summary.variants} variantes,{' '}
                {done.summary.images} photos).{' '}
                <Link href="/admin/produits" className="font-semibold underline">
                  Voir les produits
                </Link>
              </span>
            </div>
          )}
        </Card>

        <Card title="3. Copier les photos chez vous et les compresser">
          <p className="mb-4 text-[15px] text-[#555]">
            Les photos importées par lien restent hébergées sur l’autre site, qui peut les supprimer ou
            bloquer l’affichage. Cette étape les copie dans votre stockage, en WebP compressé (1200 px).
            Laissez la page ouverte pendant l’opération.
          </p>
          {external === null ? (
            <Loader2 className="size-5 animate-spin" />
          ) : external.length === 0 && !optimizing ? (
            <p className="text-success flex items-center gap-2 text-[15px]">
              <CheckCircle2 className="size-5" /> Toutes les photos des produits sont dans votre stockage.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {!optimizing && (
                <p className="text-[15px]">
                  <strong>{external.length}</strong> photo(s) encore hébergée(s) ailleurs.
                </p>
              )}
              {progress && (
                <div>
                  <div className="bg-surface h-3 overflow-hidden rounded-full">
                    <div
                      className="bg-success h-full transition-[width]"
                      style={{
                        width: `${Math.round((progress.done / Math.max(1, progress.done + (external?.length ?? 0) - (optimizing ? progress.done : 0))) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-muted mt-1.5 text-sm">
                    {progress.done} traitée(s)
                    {progress.failed.length ? ` · ${progress.failed.length} en échec` : ''}
                  </p>
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                {!optimizing ? (
                  <Button onClick={optimize} disabled={!external.length}>
                    <ImageDown className="size-4" /> Optimiser {external.length} photo(s)
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => (stopRef.current = true)}>
                    <Loader2 className="size-4 animate-spin" /> Arrêter après les photos en cours
                  </Button>
                )}
              </div>
              {progress && progress.failed.length > 0 && !optimizing && (
                <details className="border-line rounded-xl border p-4 text-sm">
                  <summary className="cursor-pointer font-semibold">
                    Photos en échec ({progress.failed.length}) : elles gardent leur lien d’origine
                  </summary>
                  <ul className="mt-2 max-h-60 overflow-y-auto text-[#555]">
                    {progress.failed.map((f, i) => (
                      <li key={i}>
                        {f.product} : {f.message}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
