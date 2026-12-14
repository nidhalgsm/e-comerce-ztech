import type { Metadata } from 'next';
import { Suspense } from 'react';
import { api, getSettings } from '@/lib/api';
import { whatsappLink } from '@/lib/utils';
import { Breadcrumb } from '@/components/catalog/catalog-view';
import { TrackOrder } from '@/components/shop/track-order';
import { ContactForm } from '@/components/shop/contact-form';
import { buttonVariants } from '@/components/ui/button';
import { SocialIcon } from '@/components/ui/social-icons';

export const metadata: Metadata = {
  title: 'Aide & contact',
  description: 'Suivi de commande, questions fréquentes et contact Z.TECH.',
};

const real = (v?: string | null) => (v && !v.startsWith('[') ? v : null);

export default async function HelpPage() {
  const [faq, settings] = await Promise.all([
    api<{ id: string; question: string; answer: string }[]>('/faq', { revalidate: 300 }).catch(() => []),
    getSettings().catch(() => null),
  ]);
  const s = settings?.store ?? {};
  const wa = whatsappLink(real(s.whatsapp) ?? '', 'Bonjour Z.TECH, j’ai une question :');
  const card = 'rounded-[14px] border border-line bg-white p-5 sm:p-7';

  return (
    <div className="container-site flex flex-col gap-12 pt-5 pb-18">
      <section className="bg-surface flex flex-col items-center gap-3 rounded-2xl px-6 py-12 text-center">
        <Breadcrumb items={[{ label: 'Aide & contact' }]} />
        <h1 className="text-[40px] font-bold tracking-tight">Comment pouvons-nous vous aider ?</h1>
        <p className="text-[#555]">
          Suivez votre commande, consultez les questions fréquentes ou écrivez-nous.
        </p>
      </section>

      <section className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div id="suivi" className={`${card} scroll-mt-6`}>
          <h2 className="mb-1 text-2xl font-semibold">Suivre ma commande</h2>
          <p className="mb-4 text-sm text-[#555]">
            Sans compte : entrez le numéro reçu après votre commande.
          </p>
          <Suspense>
            <TrackOrder />
          </Suspense>
        </div>
        <div>
          <h2 className="mb-2 text-2xl font-semibold">Questions fréquentes</h2>
          {faq.length === 0 && (
            <p className="text-muted text-sm">Les questions fréquentes arrivent bientôt.</p>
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
          <h2 className="mb-4 text-2xl font-semibold">Nous écrire</h2>
          <ContactForm />
        </div>
        <aside className="bg-ink flex flex-col gap-4 rounded-[14px] p-7 text-white">
          <h2 className="text-[22px] font-semibold">Nous contacter</h2>
          {[
            ['Téléphone', real(s.phone)],
            ['E-mail', real(s.email)],
            ['Magasin', real(s.address)],
            ['Horaires', real(s.hours)],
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
              <SocialIcon name="whatsapp" className="size-5" /> Discuter sur WhatsApp
            </a>
          )}
          {s.map_url && (
            <a
              href={s.map_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold underline"
            >
              Voir le plan d’accès
            </a>
          )}
        </aside>
      </section>
    </div>
  );
}
