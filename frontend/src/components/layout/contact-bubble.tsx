'use client';

import { useState } from 'react';
import { MessageSquareText, MessagesSquare, Phone, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { Settings } from '@/lib/types';
import { whatsappLink } from '@/lib/utils';
import { T, useT } from '@/lib/i18n/client';
import { SocialIcon } from '@/components/ui/social-icons';

type View = 'menu' | 'chat' | 'sent';

/** Bulle de contact (bas à droite) : WhatsApp, appel, message direct. */
export function ContactBubble({ settings }: { settings: Settings | null }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('menu');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const store = settings?.store ?? {};
  const wa = whatsappLink(
    store.whatsapp?.startsWith('[') ? '' : store.whatsapp,
    t('Bonjour Z.TECH, j’ai une question :'),
  );
  const phone = store.phone && !store.phone.startsWith('[') ? store.phone : null;

  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('/messages', {
        method: 'POST',
        body: JSON.stringify({
          source: 'bulle',
          phone: f.get('phone'),
          body: f.get('body'),
          website: f.get('website'),
        }),
      });
      setView('sent');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Envoi impossible, réessayez'));
    } finally {
      setBusy(false);
    }
  };

  const option =
    'flex min-h-[60px] w-full items-center gap-3 rounded-xl border border-line bg-white px-3.5 text-start hover:border-ink';

  return (
    <div className="fixed end-6 bottom-6 z-[60] flex flex-col items-end gap-3.5 max-sm:end-4 max-sm:bottom-4">
      {open && (
        <div
          role="dialog"
          aria-label={t('Nous contacter')}
          className="w-[330px] max-w-[calc(100vw-32px)] overflow-hidden rounded-[18px] bg-white shadow-2xl"
        >
          <div className="bg-ink flex items-start gap-3 px-[18px] pt-[18px] pb-4 text-white">
            <div className="flex-1">
              <p className="font-display text-lg font-semibold">
                <T>{'Besoin d’aide ?'}</T>
              </p>
              <p className="mt-1 text-[13px] leading-snug text-[#d4d4d8]">
                <T>{'Un conseiller Z.TECH vous répond.'}</T>
                {store.hours && !store.hours.startsWith('[') ? ` ${store.hours}` : ''}
              </p>
            </div>
            <button
              type="button"
              aria-label={t('Fermer')}
              onClick={() => setOpen(false)}
              className="-mt-1.5 -me-1.5 grid size-9 place-items-center rounded-lg"
            >
              <X className="size-5" />
            </button>
          </div>

          {view === 'menu' && (
            <div className="flex flex-col gap-2 p-3.5">
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className={option}>
                  <span className="grid size-[38px] shrink-0 place-items-center rounded-[10px] bg-[#16a34a] text-white">
                    <SocialIcon name="whatsapp" className="size-5" />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold">WhatsApp</span>
                    <span className="text-muted block text-xs">
                      <T>{'Réponse rapide sur votre téléphone'}</T>
                    </span>
                  </span>
                </a>
              )}
              {phone && (
                <a href={`tel:${phone.replace(/\s/g, '')}`} className={option}>
                  <span className="bg-brand-soft text-brand-dark grid size-[38px] shrink-0 place-items-center rounded-[10px]">
                    <Phone className="size-[19px]" />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold">
                      <T>{'Appeler'}</T>
                    </span>
                    <span className="text-muted block text-xs">{phone}</span>
                  </span>
                </a>
              )}
              <button type="button" onClick={() => setView('chat')} className={option}>
                <span className="bg-ink grid size-[38px] shrink-0 place-items-center rounded-[10px] text-white">
                  <MessagesSquare className="size-[19px]" />
                </span>
                <span>
                  <span className="block text-[15px] font-semibold">
                    <T>{'Écrire ici'}</T>
                  </span>
                  <span className="text-muted block text-xs">
                    <T>{'Message direct sur le site'}</T>
                  </span>
                </span>
              </button>
            </div>
          )}

          {view === 'chat' && (
            <form onSubmit={send} className="flex flex-col gap-2.5 p-3.5">
              <p className="max-w-[85%] self-start rounded-[14px_14px_14px_4px] bg-[#f4f4f5] px-3 py-2.5 text-sm">
                <T>{'Bonjour ! Comment pouvons-nous vous aider ?'}</T>
              </p>
              <label htmlFor="cb-phone" className="sr-only">
                <T>{'Téléphone'}</T>
              </label>
              <input
                id="cb-phone"
                name="phone"
                type="tel"
                required
                placeholder={t('Votre téléphone (pour vous répondre)')}
                className="focus:border-ink h-11 rounded-[10px] border border-[#d4d4d8] px-3 text-sm outline-none"
              />
              <label htmlFor="cb-body" className="sr-only">
                <T>{'Message'}</T>
              </label>
              <textarea
                id="cb-body"
                name="body"
                required
                rows={3}
                placeholder={t('Votre message…')}
                className="focus:border-ink resize-none rounded-[10px] border border-[#d4d4d8] px-3 py-2.5 text-sm outline-none"
              />
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              {error && (
                <p role="alert" className="text-[13px] text-red-700">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setView('menu')}
                  className="h-11 rounded-[10px] border border-[#d4d4d8] px-3.5 text-sm font-semibold"
                >
                  <T>{'Retour'}</T>
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="bg-brand-dark h-11 flex-1 rounded-[10px] text-sm font-semibold text-white disabled:opacity-60"
                >
                  {busy ? t('Envoi…') : t('Envoyer')}
                </button>
              </div>
            </form>
          )}

          {view === 'sent' && (
            <div role="status" className="flex flex-col items-start gap-2.5 px-[18px] py-[22px]">
              <p className="text-[15px] font-semibold">
                <T>{'Message envoyé ✓'}</T>
              </p>
              <p className="text-sm text-[#555]">
                <T>{'Nous vous répondons par téléphone ou WhatsApp.'}</T>
              </p>
              <button
                type="button"
                onClick={() => setView('menu')}
                className="h-11 rounded-[10px] border border-[#d4d4d8] px-3.5 text-sm font-semibold"
              >
                <T>{'Retour'}</T>
              </button>
            </div>
          )}
        </div>
      )}
      <button
        type="button"
        aria-label={open ? t('Fermer le contact') : t('Nous contacter')}
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setView('menu');
        }}
        className="bg-brand-dark grid size-[60px] place-items-center rounded-full text-white shadow-[0_10px_24px_rgba(194,65,12,0.35)]"
      >
        {open ? <X className="size-6" /> : <MessageSquareText className="size-[26px]" />}
      </button>
    </div>
  );
}
