'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { T } from '@/lib/i18n/client';
import { Button } from '@/components/ui/button';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <div className="container-site flex flex-col items-center gap-4 py-20 text-center">
      <h1 className="text-2xl font-bold">
        <T>{'Le site est momentanément indisponible'}</T>
      </h1>
      <p className="max-w-md text-[#555]">
        <T>{'Notre serveur ne répond pas. Réessayez dans quelques secondes.'}</T>
      </p>
      <Button onClick={reset}>
        <T>{'Réessayer'}</T>
      </Button>
    </div>
  );
}
