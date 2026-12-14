'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { inputClass } from '@/components/ui/field';

export { inputClass };
export const textareaClass =
  'w-full rounded-[10px] border border-[#d4d4d8] bg-white px-3.5 py-3 text-[15px] leading-relaxed outline-none focus:border-ink';
export const selectClass = inputClass;

export function PageHeader({
  title,
  subtitle,
  back,
  children,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-2">
      {back && (
        <Link
          href={back.href}
          className="text-brand-dark flex min-h-9 items-center gap-1 self-start text-sm font-semibold"
        >
          <ChevronLeft className="size-4" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] leading-tight font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="text-muted mt-1 text-[15px]">{subtitle}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
      </div>
    </div>
  );
}

export function Card({
  title,
  actions,
  className,
  children,
}: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn('border-line min-w-0 rounded-[14px] border bg-white p-5 sm:p-6', className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/** Interrupteur on/off accessible (bouton role="switch"). */
export function Toggle({
  checked,
  onChange,
  label,
  hideLabel,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hideLabel?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={hideLabel ? label : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-success' : 'bg-[#d4d4d8]',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </span>
      {!hideLabel && <span>{label}</span>}
    </button>
  );
}

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'bg-surface inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold whitespace-nowrap',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Empty({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="text-muted flex flex-col items-center gap-3 rounded-[14px] border border-dashed border-[#d4d4d8] px-6 py-12 text-center text-[15px]">
      {children}
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('bg-surface animate-pulse rounded-[14px]', className ?? 'h-64')} />;
}

/** Tableau : défilement horizontal sur mobile. */
export function Table({ children, minWidth = 720 }: { children: React.ReactNode; minWidth?: number }) {
  return (
    <div className="border-line overflow-x-auto rounded-[14px] border bg-white">
      <table className="w-full text-[14px]" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}
export const th = 'p-3.5 text-left text-[13px] font-semibold text-[#555] bg-[#fafafa] whitespace-nowrap';
export const td = 'p-3.5 border-t border-line align-middle';

export function Pager({
  page,
  perPage,
  total,
  onPage,
}: {
  page: number;
  perPage: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1)
    return (
      <p className="text-muted mt-3 text-sm">
        {total} résultat{total > 1 ? 's' : ''}
      </p>
    );
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <span className="text-muted">
        {total} résultats · page {page} / {pages}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="border-line flex size-10 items-center justify-center rounded-lg border bg-white disabled:opacity-40"
          aria-label="Page précédente"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          className="border-line flex size-10 items-center justify-center rounded-lg border bg-white disabled:opacity-40"
          aria-label="Page suivante"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}

/** Panneau latéral (formulaires d’édition) basé sur <dialog> : Échap et focus gérés par le navigateur. */
export function Drawer({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={cn(
        'fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full bg-white p-0 shadow-2xl backdrop:bg-black/40',
        wide ? 'max-w-[720px]' : 'max-w-[520px]',
      )}
    >
      {open && (
        <div className="flex h-full flex-col">
          <div className="border-line flex items-center justify-between gap-3 border-b px-5 py-4">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="hover:bg-surface flex size-10 items-center justify-center rounded-lg"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {footer && (
            <div className="border-line flex flex-wrap justify-end gap-2.5 border-t px-5 py-4">{footer}</div>
          )}
        </div>
      )}
    </dialog>
  );
}

/** Champs simples réutilisés dans les formulaires du back-office. */
export function Label({
  htmlFor,
  children,
  hint,
}: {
  htmlFor: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="flex flex-col gap-0.5 text-sm font-medium">
      <span>{children}</span>
      {hint && <span className="text-muted text-[13px] font-normal">{hint}</span>}
    </label>
  );
}

export function TextInput({
  label,
  id,
  hint,
  className,
  ...props
}: React.ComponentProps<'input'> & { label: string; id: string; hint?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id} hint={hint}>
        {label}
        {props.required && <span className="text-brand-dark"> *</span>}
      </Label>
      <input id={id} className={inputClass} {...props} />
    </div>
  );
}

export function TextArea({
  label,
  id,
  hint,
  className,
  ...props
}: React.ComponentProps<'textarea'> & { label: string; id: string; hint?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id} hint={hint}>
        {label}
        {props.required && <span className="text-brand-dark"> *</span>}
      </Label>
      <textarea id={id} rows={4} className={textareaClass} {...props} />
    </div>
  );
}

/** Nombre décimal saisi au format tunisien (virgule acceptée) → number | null. */
export const toNumber = (v: string) => {
  const n = Number(v.replace(/\s/g, '').replace(',', '.'));
  return v.trim() === '' || Number.isNaN(n) ? null : n;
};

/** Date ISO → valeur d’un <input type="datetime-local"> (heure locale). */
export const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleString('fr-TN', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
