'use client';

import { useState } from 'react';
import { Check, Mail, MessageCircle, Phone, RotateCcw } from 'lucide-react';
import { cn, whatsappLink } from '@/lib/utils';
import { errorText, useAdmin, useAdminData, type Paged } from '@/components/admin/use-admin';
import { Badge, Empty, PageHeader, Pager, Skeleton, shortDate } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface Message {
  id: string;
  source: 'bulle' | 'contact';
  name: string | null;
  phone: string | null;
  email: string | null;
  subject: string | null;
  body: string;
  status: 'nouveau' | 'traite';
  created_at: string;
}

export default function MessagesPage() {
  const { call, toast } = useAdmin();
  const [status, setStatus] = useState<'nouveau' | 'traite' | ''>('nouveau');
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page: String(page), perPage: '20' });
  if (status) qs.set('status', status);
  const { data, setData, error } = useAdminData<Paged<Message>>(
    `/messages?${qs.toString()}`,
    'ztech:new-message',
  );

  const mark = async (m: Message, next: Message['status']) => {
    try {
      await call(`/messages/${m.id}`, { method: 'PATCH', body: { status: next } });
      setData(
        (d) =>
          d && {
            ...d,
            items:
              status && status !== next
                ? d.items.filter((x) => x.id !== m.id)
                : d.items.map((x) => (x.id === m.id ? { ...x, status: next } : x)),
            total: status && status !== next ? d.total - 1 : d.total,
          },
      );
      toast(next === 'traite' ? 'Message traité' : 'Message remis en non lu');
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Messages"
        subtitle="Messages reçus par la bulle de contact et le formulaire de la page Aide."
      />
      <div className="mb-5 flex gap-1.5" role="tablist" aria-label="Filtrer les messages">
        {(
          [
            ['nouveau', 'À traiter'],
            ['traite', 'Traités'],
            ['', 'Tous'],
          ] as const
        ).map(([v, l]) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={status === v}
            onClick={() => {
              setStatus(v);
              setPage(1);
            }}
            className={cn(
              'h-10 rounded-full border px-4 text-sm font-medium',
              status === v ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink bg-white',
            )}
          >
            {l}
          </button>
        ))}
      </div>
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton />
      ) : data.items.length === 0 ? (
        <Empty>{status === 'nouveau' ? 'Aucun message à traiter. Bravo !' : 'Aucun message.'}</Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {data.items.map((m) => {
              const wa = m.phone
                ? whatsappLink(
                    m.phone,
                    `Bonjour ${m.name ?? ''}, ici Z.TECH. Nous avons bien reçu votre message : `,
                  )
                : null;
              return (
                <li
                  key={m.id}
                  className={cn(
                    'rounded-[14px] border bg-white p-5',
                    m.status === 'nouveau' ? 'border-brand' : 'border-line',
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{m.name || 'Sans nom'}</p>
                      <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#555]">
                        {m.phone && (
                          <a href={`tel:${m.phone}`} className="flex items-center gap-1.5">
                            <Phone className="size-3.5" />
                            {m.phone}
                          </a>
                        )}
                        {m.email && (
                          <a href={`mailto:${m.email}`} className="flex items-center gap-1.5 break-all">
                            <Mail className="size-3.5" />
                            {m.email}
                          </a>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{m.source === 'bulle' ? 'Bulle' : 'Formulaire'}</Badge>
                      <span className="text-muted text-sm">{shortDate(m.created_at)}</span>
                    </div>
                  </div>
                  {m.subject && <p className="mt-3 text-sm font-semibold">{m.subject}</p>}
                  <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-line">{m.body}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noopener"
                        className="flex h-10 items-center gap-2 rounded-[10px] bg-[#16a34a] px-4 text-sm font-semibold text-white"
                      >
                        <MessageCircle className="size-4" /> Répondre sur WhatsApp
                      </a>
                    )}
                    {m.status === 'nouveau' ? (
                      <Button size="sm" variant="outline" onClick={() => mark(m, 'traite')}>
                        <Check className="size-4" /> Marquer comme traité
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => mark(m, 'nouveau')}>
                        <RotateCcw className="size-4" /> Remettre à traiter
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <Pager page={data.page} perPage={data.perPage} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
