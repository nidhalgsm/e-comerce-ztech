'use client';

import { Button } from '@/components/ui/button';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container-site flex flex-col items-center gap-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Le site est momentanément indisponible</h1>
      <p className="max-w-md text-[#555]">Notre serveur ne répond pas. Réessayez dans quelques secondes.</p>
      <Button onClick={reset}>Réessayer</Button>
    </div>
  );
}
