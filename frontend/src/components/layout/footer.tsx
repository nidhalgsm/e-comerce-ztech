import Image from 'next/image';
import Link from 'next/link';
import { CreditCard, Headphones, Mail, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';
import type { Settings } from '@/lib/types';
import { SocialIcon } from '@/components/ui/social-icons';
import { NewsletterForm } from './newsletter-form';

const real = (v?: string | null) => (v && !v.startsWith('[') ? v : null);

const trust = [
  { icon: Truck, title: 'LIVRAISON RAPIDE', text: 'Partout en Tunisie' },
  { icon: Headphones, title: 'SERVICE CLIENT', text: 'Conseil avant et après l’achat' },
  { icon: CreditCard, title: 'PAIEMENT À LA LIVRAISON', text: 'Payez à la réception' },
  { icon: ShieldCheck, title: 'GARANTIE', text: 'Produits neufs et garantis' },
];

function FooterTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-[18px]">
      <h2 className="text-ink font-sans text-sm font-bold tracking-wider">{children}</h2>
      <span aria-hidden="true" className="bg-brand-dark mt-2.5 block h-[3px] w-7" />
    </div>
  );
}

export function Footer({ settings }: { settings: Settings | null }) {
  const s = settings?.store ?? {};
  const social = settings?.social ?? {};
  return (
    <footer>
      <section aria-label="Nos engagements" className="border-brand-dark bg-ink border-b-[3px]">
        <div className="container-site grid grid-cols-2 gap-7 py-11 md:grid-cols-4">
          {trust.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex flex-col items-center gap-3 text-center">
              <span className="bg-ink-soft grid size-[60px] place-items-center rounded-full">
                <Icon className="size-6 text-white" strokeWidth={1.8} />
              </span>
              <span className="text-[13px] font-bold tracking-wider text-white">{title}</span>
              <span className="text-[13px] text-[#d4d4d8]">{text}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="bg-white text-sm text-[#555]">
        <div className="container-site grid gap-9 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-4">
            <Image
              src="/logo.png"
              alt="Z.TECH"
              width={150}
              height={34}
              className="h-[34px] w-auto self-start"
            />
            <p className="leading-relaxed">
              Smartphones et accessoires, neufs et garantis, livrés partout en Tunisie.
            </p>
            <div className="flex gap-2.5">
              {(['facebook', 'instagram', 'tiktok'] as const).map((n) =>
                social[n] ? (
                  <a
                    key={n}
                    href={social[n]!}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={n}
                    className="border-line text-ink hover:border-ink grid size-11 place-items-center rounded-full border"
                  >
                    <SocialIcon name={n} className="size-[18px]" />
                  </a>
                ) : null,
              )}
            </div>
          </div>
          <div>
            <FooterTitle>NEWSLETTER</FooterTitle>
            <p className="mb-3.5 leading-relaxed">Recevez nos offres et nouveautés avant tout le monde.</p>
            <NewsletterForm />
          </div>
          <div>
            <FooterTitle>SUPPORT</FooterTitle>
            <ul className="flex flex-col gap-3">
              {[
                { icon: MapPin, value: real(s.address) },
                { icon: Mail, value: real(s.email), href: real(s.email) && `mailto:${s.email}` },
                {
                  icon: Phone,
                  value: real(s.phone),
                  href: real(s.phone) && `tel:${s.phone!.replace(/\s/g, '')}`,
                },
              ]
                .filter((x) => x.value)
                .map(({ icon: Icon, value, href }) => (
                  <li key={value} className="flex items-start gap-3">
                    <span className="bg-brand-soft grid size-8 shrink-0 place-items-center rounded-full">
                      <Icon className="text-brand-dark size-4" />
                    </span>
                    {href ? (
                      <a href={href} className="hover:text-brand-dark pt-1.5">
                        {value}
                      </a>
                    ) : (
                      <span className="pt-1.5">{value}</span>
                    )}
                  </li>
                ))}
              {real(s.hours) && <li className="pl-11">{s.hours}</li>}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <FooterTitle>ESPACE CLIENT</FooterTitle>
              <ul className="flex flex-col gap-3">
                <li>
                  <Link href="/compte" className="hover:text-brand-dark">
                    Mon compte
                  </Link>
                </li>
                <li>
                  <Link href="/compte?onglet=commandes" className="hover:text-brand-dark">
                    Mes commandes
                  </Link>
                </li>
                <li>
                  <Link href="/panier" className="hover:text-brand-dark">
                    Panier
                  </Link>
                </li>
                <li>
                  <Link href="/favoris" className="hover:text-brand-dark">
                    Favoris
                  </Link>
                </li>
                <li>
                  <Link href="/comparateur" className="hover:text-brand-dark">
                    Comparateur
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <FooterTitle>INFOS</FooterTitle>
              <ul className="flex flex-col gap-3">
                <li>
                  <Link href="/infos/livraison-retours" className="hover:text-brand-dark">
                    Livraison &amp; retours
                  </Link>
                </li>
                <li>
                  <Link href="/infos/garantie" className="hover:text-brand-dark">
                    Garantie
                  </Link>
                </li>
                <li>
                  <Link href="/infos/cgv" className="hover:text-brand-dark">
                    CGV
                  </Link>
                </li>
                <li>
                  <Link href="/infos/confidentialite" className="hover:text-brand-dark">
                    Confidentialité
                  </Link>
                </li>
                <li>
                  <Link href="/aide" className="hover:text-brand-dark">
                    Aide &amp; contact
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="border-line border-t">
          <div className="container-site text-muted flex flex-wrap justify-between gap-2 py-[18px] text-[13px]">
            <span>© {new Date().getFullYear()} Z.TECH. Tous droits réservés.</span>
            <span>Paiement à la livraison · Carte bancaire bientôt</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
