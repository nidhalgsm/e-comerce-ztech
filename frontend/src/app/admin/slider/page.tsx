'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import { IMAGE_ACCEPT, MediaInput, isVideo } from '@/components/admin/upload';
import {
  Badge,
  Card,
  Drawer,
  Empty,
  Label,
  PageHeader,
  Skeleton,
  TextInput,
  Toggle,
  fromLocalInput,
  inputClass,
  shortDate,
  toLocalInput,
} from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface Slide {
  id: string;
  position: number;
  media_type: 'image' | 'video';
  media_url: string;
  mobile_media_url: string | null;
  poster_url: string | null;
  alt: string | null;
  link_url: string | null;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}
interface Banner {
  id: string;
  slot: string;
  image_url: string;
  alt: string | null;
  link_url: string | null;
  position: number;
  is_active: boolean;
}
type SlideForm = Omit<Slide, 'id' | 'position' | 'media_url'> & {
  id?: string;
  media_url: string | null;
  starts: string;
  ends: string;
};
type BannerForm = Omit<Banner, 'id' | 'image_url'> & { id?: string; image_url: string | null };

const MEDIA_ACCEPT = `${IMAGE_ACCEPT},video/mp4,video/webm`;
const SLOTS: Record<string, string> = { home_1: 'Accueil — bannière 1', home_2: 'Accueil — bannière 2' };

function Preview({ url, className }: { url: string; className?: string }) {
  return isVideo(url) ? (
    <video src={url} muted playsInline loop autoPlay className={cn('object-cover', className)} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={cn('object-cover', className)} />
  );
}

export default function SliderPage() {
  const { call, toast } = useAdmin();
  const slides = useAdminData<Slide[]>('/slides');
  const banners = useAdminData<Banner[]>('/banners');
  const [slide, setSlide] = useState<SlideForm | null>(null);
  const [banner, setBanner] = useState<BannerForm | null>(null);
  const [formError, setFormError] = useState('');
  const [now] = useState(() => Date.now());
  const activeCount = (slides.data ?? []).filter((s) => s.is_active).length;

  const setS = <K extends keyof SlideForm>(k: K, v: SlideForm[K]) => setSlide((f) => f && { ...f, [k]: v });
  const setB = <K extends keyof BannerForm>(k: K, v: BannerForm[K]) =>
    setBanner((f) => f && { ...f, [k]: v });

  const saveSlide = async () => {
    if (!slide) return;
    if (!slide.media_url) return setFormError('Choisissez une photo ou une vidéo');
    const { id, starts, ends, ...rest } = slide;
    const body = {
      ...rest,
      media_type: isVideo(rest.media_url) ? 'video' : 'image',
      alt: rest.alt?.trim() || null,
      link_url: rest.link_url?.trim() || null,
      starts_at: fromLocalInput(starts),
      ends_at: fromLocalInput(ends),
      ...(id ? {} : { position: slides.data?.length ?? 0 }),
    };
    try {
      await call(id ? `/slides/${id}` : '/slides', { method: id ? 'PATCH' : 'POST', body });
      toast('Slide enregistrée');
      setSlide(null);
      slides.reload();
    } catch (e) {
      setFormError(errorText(e));
    }
  };
  const removeSlide = async () => {
    if (!slide?.id || !window.confirm('Supprimer cette slide ?')) return;
    await call(`/slides/${slide.id}`, { method: 'DELETE' }).catch((e) => toast(errorText(e), 'error'));
    setSlide(null);
    slides.reload();
  };
  const toggleSlide = async (s: Slide, v: boolean) => {
    try {
      await call(`/slides/${s.id}`, { method: 'PATCH', body: { is_active: v } });
      slides.setData((d) => d && d.map((x) => (x.id === s.id ? { ...x, is_active: v } : x)));
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };
  const move = async (i: number, dir: -1 | 1) => {
    const list = [...(slides.data ?? [])];
    [list[i], list[i + dir]] = [list[i + dir]!, list[i]!];
    slides.setData(list);
    await call('/slides-order', { method: 'PUT', body: { ids: list.map((s) => s.id) } }).catch((e) =>
      toast(errorText(e), 'error'),
    );
  };

  const saveBanner = async () => {
    if (!banner) return;
    if (!banner.image_url) return setFormError('Choisissez une image');
    const { id, ...rest } = banner;
    try {
      await call(id ? `/banners/${id}` : '/banners', {
        method: id ? 'PATCH' : 'POST',
        body: { ...rest, alt: rest.alt?.trim() || null, link_url: rest.link_url?.trim() || null },
      });
      toast('Bannière enregistrée');
      setBanner(null);
      banners.reload();
    } catch (e) {
      setFormError(errorText(e));
    }
  };
  const removeBanner = async () => {
    if (!banner?.id || !window.confirm('Supprimer cette bannière ?')) return;
    await call(`/banners/${banner.id}`, { method: 'DELETE' }).catch((e) => toast(errorText(e), 'error'));
    setBanner(null);
    banners.reload();
  };

  return (
    <>
      <PageHeader
        title="Slider et bannières"
        subtitle="Le slider de l’accueil accepte de 1 à 6 slides actives : photos ou vidéos."
      >
        <Button
          size="sm"
          disabled={activeCount >= 6}
          title={activeCount >= 6 ? 'Maximum 6 slides actives' : undefined}
          onClick={() => {
            setFormError('');
            setSlide({
              media_type: 'image',
              media_url: null,
              mobile_media_url: null,
              poster_url: null,
              alt: '',
              link_url: '',
              is_active: true,
              starts_at: null,
              ends_at: null,
              starts: '',
              ends: '',
            });
          }}
        >
          <Plus className="size-4" /> Nouvelle slide
        </Button>
      </PageHeader>

      <Card title={`Slider de l’accueil · ${activeCount}/6 actives`} className="mb-6">
        {slides.error && <Alert>{slides.error}</Alert>}
        {!slides.data ? (
          <Skeleton className="h-40" />
        ) : slides.data.length === 0 ? (
          <Empty>
            Le slider est vide : l’accueil commence directement par les catégories. Ajoutez une photo de votre
            nouveau modèle !
          </Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {slides.data.map((s, i) => {
              const scheduled =
                (s.starts_at && Date.parse(s.starts_at) > now) || (s.ends_at && Date.parse(s.ends_at) < now);
              return (
                <li
                  key={s.id}
                  className={cn(
                    'border-line flex flex-wrap items-center gap-4 rounded-xl border p-3',
                    !s.is_active && 'opacity-60',
                  )}
                >
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                      aria-label="Monter"
                      className="flex size-9 items-center justify-center disabled:opacity-30"
                    >
                      <ArrowUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={i === slides.data!.length - 1}
                      onClick={() => move(i, 1)}
                      aria-label="Descendre"
                      className="flex size-9 items-center justify-center disabled:opacity-30"
                    >
                      <ArrowDown className="size-4" />
                    </button>
                  </div>
                  <div className="bg-surface aspect-[21/9] w-44 shrink-0 overflow-hidden rounded-lg">
                    <Preview url={s.media_url} className="size-full" />
                  </div>
                  <div className="min-w-[160px] flex-1 text-sm">
                    <p className="font-semibold">{s.alt || 'Sans description'}</p>
                    <p className="text-muted">{s.link_url || 'Pas de lien'}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge>{s.media_type === 'video' ? 'Vidéo' : 'Photo'}</Badge>
                      {s.mobile_media_url && <Badge>Version mobile</Badge>}
                      {scheduled && (
                        <Badge className="bg-[#eef2ff] text-[#3730a3]">
                          {s.starts_at && Date.parse(s.starts_at) > now
                            ? `À partir du ${shortDate(s.starts_at)}`
                            : 'Terminée'}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Toggle
                    label={`Slide ${i + 1} active`}
                    hideLabel
                    checked={s.is_active}
                    onChange={(v) => toggleSlide(s, v)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setFormError('');
                      setSlide({ ...s, starts: toLocalInput(s.starts_at), ends: toLocalInput(s.ends_at) });
                    }}
                  >
                    <Pencil className="size-4" /> Modifier
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card
        title="Bannières de l’accueil"
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setFormError('');
              setBanner({
                slot: 'home_1',
                image_url: null,
                alt: '',
                link_url: '',
                position: 0,
                is_active: true,
              });
            }}
          >
            <Plus className="size-4" /> Nouvelle bannière
          </Button>
        }
      >
        <p className="text-muted mb-4 text-[13px]">
          Deux bannières côte à côte sous les catégories (ex. promo du mois, accessoires).
        </p>
        {!banners.data ? (
          <Skeleton className="h-40" />
        ) : banners.data.length === 0 ? (
          <Empty>Aucune bannière.</Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {banners.data.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setFormError('');
                  setBanner(b);
                }}
                className={cn(
                  'border-line hover:border-ink flex flex-col overflow-hidden rounded-xl border text-left',
                  !b.is_active && 'opacity-60',
                )}
              >
                <Preview url={b.image_url} className="aspect-[2/1] w-full" />
                <span className="flex items-center justify-between gap-2 p-3 text-sm">
                  <span className="font-semibold">{SLOTS[b.slot] ?? b.slot}</span>
                  {!b.is_active && <Badge>Masquée</Badge>}
                </span>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Drawer
        open={Boolean(slide)}
        title={slide?.id ? 'Modifier la slide' : 'Nouvelle slide'}
        onClose={() => setSlide(null)}
        wide
        footer={
          <>
            {slide?.id && (
              <Button variant="ghost" className="mr-auto text-red-700" onClick={removeSlide}>
                Supprimer
              </Button>
            )}
            <Button variant="outline" onClick={() => setSlide(null)}>
              Annuler
            </Button>
            <Button onClick={saveSlide}>Enregistrer</Button>
          </>
        }
      >
        {slide && (
          <div className="flex flex-col gap-5">
            {formError && <Alert>{formError}</Alert>}
            <MediaInput
              id="s-media"
              label="Photo ou vidéo (ordinateur)"
              hint="Format large conseillé : 1920 × 720 (photos compressées automatiquement). Vidéo MP4/WebM, 25 Mo max., sans son."
              purpose="slide"
              accept={MEDIA_ACCEPT}
              value={slide.media_url}
              onChange={(u) => setS('media_url', u)}
              aspect="aspect-[21/8]"
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <MediaInput
                id="s-mobile"
                label="Version mobile"
                hint="Facultatif · format 4:5 conseillé"
                purpose="slide"
                accept={MEDIA_ACCEPT}
                value={slide.mobile_media_url}
                onChange={(u) => setS('mobile_media_url', u)}
                aspect="aspect-[4/5] max-w-[220px]"
              />
              {isVideo(slide.media_url) && (
                <MediaInput
                  id="s-poster"
                  label="Image d’attente de la vidéo"
                  hint="Affichée pendant le chargement"
                  purpose="slide"
                  value={slide.poster_url}
                  onChange={(u) => setS('poster_url', u)}
                  aspect="aspect-[21/8]"
                />
              )}
            </div>
            <TextInput
              id="s-alt"
              label="Description"
              hint="Pour Google et les lecteurs d’écran. Ex. Nouveau Galaxy S26 disponible"
              value={slide.alt ?? ''}
              onChange={(e) => setS('alt', e.target.value)}
            />
            <TextInput
              id="s-link"
              label="Lien au clic"
              hint="Ex. /produit/galaxy-s26 ou /promos"
              value={slide.link_url ?? ''}
              onChange={(e) => setS('link_url', e.target.value)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="s-start" hint="Facultatif">
                  Afficher à partir du
                </Label>
                <input
                  id="s-start"
                  type="datetime-local"
                  value={slide.starts}
                  onChange={(e) => setS('starts', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="s-end" hint="Facultatif">
                  Jusqu’au
                </Label>
                <input
                  id="s-end"
                  type="datetime-local"
                  value={slide.ends}
                  onChange={(e) => setS('ends', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <Toggle label="Slide active" checked={slide.is_active} onChange={(v) => setS('is_active', v)} />
          </div>
        )}
      </Drawer>

      <Drawer
        open={Boolean(banner)}
        title={banner?.id ? 'Modifier la bannière' : 'Nouvelle bannière'}
        onClose={() => setBanner(null)}
        footer={
          <>
            {banner?.id && (
              <Button variant="ghost" className="mr-auto text-red-700" onClick={removeBanner}>
                Supprimer
              </Button>
            )}
            <Button variant="outline" onClick={() => setBanner(null)}>
              Annuler
            </Button>
            <Button onClick={saveBanner}>Enregistrer</Button>
          </>
        }
      >
        {banner && (
          <div className="flex flex-col gap-5">
            {formError && <Alert>{formError}</Alert>}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="bn-slot">Emplacement</Label>
              <select
                id="bn-slot"
                value={banner.slot}
                onChange={(e) => setB('slot', e.target.value)}
                className={inputClass}
              >
                {Object.entries(SLOTS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <MediaInput
              id="bn-img"
              label="Image"
              hint="Format 2:1 conseillé (1200 × 600)"
              purpose="banner"
              value={banner.image_url}
              onChange={(u) => setB('image_url', u)}
              aspect="aspect-[2/1]"
            />
            <TextInput
              id="bn-alt"
              label="Description"
              value={banner.alt ?? ''}
              onChange={(e) => setB('alt', e.target.value)}
            />
            <TextInput
              id="bn-link"
              label="Lien au clic"
              hint="Ex. /categorie/accessoires"
              value={banner.link_url ?? ''}
              onChange={(e) => setB('link_url', e.target.value)}
            />
            <Toggle label="Visible" checked={banner.is_active} onChange={(v) => setB('is_active', v)} />
          </div>
        )}
      </Drawer>
    </>
  );
}
