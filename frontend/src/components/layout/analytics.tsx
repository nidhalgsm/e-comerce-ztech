'use client';

import Script from 'next/script';
import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { GA_ID, ecommerce } from '@/lib/analytics';

/** Balise Google Analytics + suivi des changements de page (navigation sans rechargement). */
export function Analytics() {
  const pathname = usePathname();
  const params = useSearchParams();
  useEffect(() => {
    if (!GA_ID || !window.gtag || pathname.startsWith('/admin')) return;
    window.gtag('config', GA_ID, { page_path: `${pathname}${params.size ? `?${params}` : ''}` });
  }, [pathname, params]);

  if (!GA_ID) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}',{anonymize_ip:true,send_page_view:false});`}
      </Script>
    </>
  );
}

/** Événement « produit vu » (fiche produit). */
export function TrackViewItem({ id, name, price }: { id: string; name: string; price: number | null }) {
  useEffect(() => {
    const t = setTimeout(
      () => ecommerce('view_item', price ?? 0, [{ item_id: id, item_name: name, price: price ?? 0 }]),
      800,
    );
    return () => clearTimeout(t);
  }, [id, name, price]);
  return null;
}
