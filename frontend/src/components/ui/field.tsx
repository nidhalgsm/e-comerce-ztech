import { cn } from '@/lib/utils';
import { T } from '@/lib/i18n/client';

export const inputClass =
  'h-12 w-full rounded-[10px] border border-[#d4d4d8] bg-white px-3.5 text-[15px] outline-none focus:border-ink aria-[invalid=true]:border-red-600';

/** Champ de formulaire avec étiquette visible et message d’erreur. */
export function Field({
  label,
  name,
  required,
  optional,
  error,
  className,
  children,
  ...input
}: React.ComponentProps<'input'> & {
  label: string;
  optional?: boolean;
  error?: string;
  children?: React.ReactNode;
}) {
  const id = input.id ?? `f-${name}`;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required && <span className="text-brand-dark"> *</span>}
        {optional && (
          <span className="text-muted font-normal">
            {' '}
            <T>{'(facultatif)'}</T>
          </span>
        )}
      </label>
      {children ?? (
        <input
          id={id}
          name={name}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : undefined}
          className={inputClass}
          {...input}
        />
      )}
      {error && (
        <p id={`${id}-err`} className="text-[13px] text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function Alert({
  kind = 'error',
  children,
}: {
  kind?: 'error' | 'success' | 'info';
  children: React.ReactNode;
}) {
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-xl px-4 py-3 text-sm',
        kind === 'error' && 'bg-red-50 text-red-800',
        kind === 'success' && 'text-success bg-[#ecfdf3]',
        kind === 'info' && 'bg-surface text-ink',
      )}
    >
      {children}
    </div>
  );
}
