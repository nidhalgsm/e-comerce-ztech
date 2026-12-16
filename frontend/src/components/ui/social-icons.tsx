import type { Settings } from '@/lib/types';
import { cn, whatsappLink } from '@/lib/utils';

const paths = {
  facebook: 'M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V8Z',
  instagram:
    'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17.5 6.5h.01',
  tiktok: 'M14 4v10.5a3.5 3.5 0 1 1-3-3.46M14 4c.5 2.5 2.5 4 5 4',
  youtube:
    'M3 8.5A3.5 3.5 0 0 1 6.5 5h11A3.5 3.5 0 0 1 21 8.5v7a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 15.5v-7Z M10 9.5v5l4.5-2.5L10 9.5Z',
  whatsapp:
    'M4 20l1.3-3.9A8 8 0 1 1 8 19Z M9 9.5c.5 2 2 3.5 4 4l1.2-1.2 2 1-.4 1.5c-3.5.3-7.5-3.7-7.2-7.2l1.5-.4 1 2Z',
} as const;

export type SocialName = keyof typeof paths;

export function SocialIcon({ name, className }: { name: SocialName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={paths[name]} />
    </svg>
  );
}

const LABELS: Record<SocialName, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  whatsapp: 'WhatsApp',
};

const real = (v?: string | null) => (v && !v.startsWith('[') ? v : null);

/** Liens des réseaux remplis dans Back-office › Paramètres (WhatsApp : numéro de la boutique). */
export function socialLinks(settings: Settings | null) {
  const s = settings?.social ?? {};
  const list: { name: SocialName; href: string }[] = [];
  for (const name of ['facebook', 'instagram', 'tiktok', 'youtube'] as const) {
    const href = real(s[name]);
    if (href) list.push({ name, href });
  }
  const wa = whatsappLink(real(settings?.store?.whatsapp) ?? '', 'Bonjour Z.TECH !');
  if (wa) list.push({ name: 'whatsapp', href: wa });
  return list;
}

/** Rangée de logos : « bar » = petits logos du bandeau du haut, « round » = pastilles du pied de page. */
export function SocialLinks({
  settings,
  variant = 'round',
  className,
}: {
  settings: Settings | null;
  variant?: 'bar' | 'round';
  className?: string;
}) {
  const links = socialLinks(settings);
  if (links.length === 0) return null;
  return (
    <ul className={cn('flex items-center', variant === 'bar' ? 'gap-1' : 'gap-2.5', className)}>
      {links.map(({ name, href }) => (
        <li key={name}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Z.TECH sur ${LABELS[name]}`}
            title={LABELS[name]}
            className={
              variant === 'bar'
                ? 'grid size-7 place-items-center rounded-full text-[#d4d4d8] hover:bg-white/10 hover:text-white'
                : 'border-line text-ink hover:border-ink hover:bg-ink grid size-11 place-items-center rounded-full border hover:text-white'
            }
          >
            <SocialIcon name={name} className={variant === 'bar' ? 'size-4' : 'size-[18px]'} />
          </a>
        </li>
      ))}
    </ul>
  );
}
