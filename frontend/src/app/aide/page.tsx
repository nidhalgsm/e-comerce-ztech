import type { Metadata } from 'next';
import { Suspense } from 'react';
import { api, getSettings } from '@/lib/api';
import { mapLinks, whatsappLink } from '@/lib/utils';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { TrackOrder } from '@/components/shop/track-order';
import { ContactForm } from '@/components/shop/contact-form';
import { buttonVariants } from '@/components/ui/button';
import { SocialIcon, SocialLinks } from '@/components/ui/social-icons';
import { T } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t('Aide & contact'),
    description: t('Suivi de commande, questions fréquentes et contact Z.TECH.'),
  };
}

const real = (v?: string | null) => (v && !v.startsWith('[') ? v : null);

export default async function HelpPage() {
  const t = await getT();
  const [faq, settings] = await Promise.all([
    api<{ id: string; question: string; answer: string }[]>('/faq', { revalidate: 300 }).catch(() => []),
    getSettings().catch(() => null),
  ]);
  const s = settings?.store ?? {};
  const wa = whatsappLink(real(s.whatsapp) ?? '', t('Bonjour Z.TECH, j’ai une question :'));
  const map = mapLinks(s);
  const card = 'rounded-[14px] border border-line bg-white p-5 sm:p-7';

  return (
    <div className="container-site flex flex-col gap-12 pt-5 pb-18">
      <section className="bg-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-12 text-center">
        <Breadcrumb items={[{ label: t('Aide & contact') }]} />
        <h1 className="text-[40px] font-bold tracking-tight">
          <T>{'Comment pouvons-nous vous aider ?'}</T>
        </h1>
        <p className="text-[#555]">
          <T>{'Suivez votre commande, consultez les questions fréquentes ou écrivez-nous.'}</T>
        </p>
      </section>

      <section className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div id="suivi" className={`${card} scroll-mt-6`}>
          <h2 className="mb-1 text-2xl font-semibold">
            <T>{'Suivre ma commande'}</T>
          </h2>
          <p className="mb-4 text-sm text-[#555]">
            <T>{'Sans compte : entrez le numéro reçu après votre commande.'}</T>
          </p>
          <Suspense>
            <TrackOrder />
          </Suspense>
        </div>
        <div>
          <h2 className="mb-2 text-2xl font-semibold">
            <T>{'Questions fréquentes'}</T>
          </h2>
          {faq.length === 0 && (
            <p className="text-muted text-sm">
              <T>{'Les questions fréquentes arrivent bientôt.'}</T>
            </p>
          )}
          {faq.map((q) => (
            <details key={q.id} className="border-b border-[#ececec] py-1">
              <summary className="flex min-h-14 cursor-pointer items-center text-base font-semibold">
                {q.question}
              </summary>
              <p className="pb-4 leading-relaxed whitespace-pre-line text-[#555]">{q.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className={card}>
          <h2 className="mb-4 text-2xl font-semibold">
            <T>{'Nous écrire'}</T>
          </h2>
          <ContactForm />
        </div>
        <aside className="bg-ink flex flex-col gap-4 rounded-[14px] p-7 text-white">
          <h2 className="text-[22px] font-semibold">
            <T>{'Nous contacter'}</T>
          </h2>
          {[
            [t('Téléphone'), real(s.phone)],
            [t('E-mail'), real(s.email)],
            [t('Magasin'), real(s.address)],
            [t('Horaires'), real(s.hours)],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <div className="text-[13px] text-[#d4d4d8]">{k}</div>
                <div className="font-semibold">{v}</div>
              </div>
            ))}
          {wa && (
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'whatsapp' })}
            >
              <SocialIcon name="whatsapp" className="size-5" /> <T>{'Discuter sur WhatsApp'}</T>
            </a>
          )}
          {map && (
            <a
              href={map.directions}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold underline"
            >
              <T>{'Itinéraire vers le magasin'}</T>
            </a>
          )}
          <SocialLinks settings={settings} variant="bar" className="-ms-1.5" />
        </aside>
      </section>

      {map && (
        <section aria-labelledby="plan" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="plan" className="text-2xl font-semibold">
              <T>{'Notre magasin'}</T>
            </h2>
            <a
              href={map.directions}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'outline' })}
            >
              <T>{'Ouvrir dans Google Maps'}</T>
            </a>
          </div>
          <iframe
            title={t('Plan d’accès au magasin Z.TECH')}
            src={map.embed}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="border-line h-[380px] w-full rounded-[14px] border"
          />
        </section>
      )}
    </div>
  );
}
