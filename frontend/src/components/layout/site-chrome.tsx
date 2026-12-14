'use client';

import { usePathname } from 'next/navigation';

/** Le back-office (/admin) a sa propre mise en page : pas d’en-tête ni de pied de page de la boutique. */
export function SiteChrome({
  header,
  footer,
  extra,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  extra: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return <>{children}</>;
  return (
    <>
      {header}
      <main id="contenu" className="flex-1">
        {children}
      </main>
      {footer}
      {extra}
    </>
  );
}
