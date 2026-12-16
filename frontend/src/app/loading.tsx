import { getT } from '@/lib/i18n/server';

export default async function Loading() {
  const t = await getT();
  return (
    <div className="container-site py-10" aria-busy="true" aria-label={t('Chargement')}>
      <div className="bg-surface h-[420px] animate-pulse rounded-2xl" />
    </div>
  );
}
