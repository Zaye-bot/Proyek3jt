import { useEffect, useRef, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { useExitPresence } from '../../hooks/useExitPresence';
import { useDialogFocus } from '../../hooks/useDialogFocus';

export type BadgeTone = 'neutral' | 'positive' | 'warning' | 'danger' | 'accent';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-surface text-ink border-line',
  positive: 'bg-[#E5EFE6] text-[#2F5B3A] border-[#C3D8C7]',
  warning: 'bg-[#F8ECD9] text-[#7A531E] border-[#E6CFA8]',
  danger: 'bg-[#F7E2E2] text-[#8A3535] border-[#E8C4C4]',
  accent: 'bg-surface text-ink border-line',
};

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  live = false,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  live?: boolean;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
          {live && (
            <span className="inline-flex items-center rounded-full border border-[#C3D8C7] bg-[#E5EFE6] px-2.5 py-0.5 text-[11px] font-semibold text-[#2F5B3A]">
              Langsung di website
            </span>
          )}
        </div>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-card/80 p-6 shadow-[0_6px_16px_rgba(41,39,35,0.08)] transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(41,39,35,0.12)] ${className}`}>
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  formatValue,
}: {
  label: string;
  value: string | number;
  hint?: string;
  formatValue?: (value: number) => string;
}) {
  return (
    <Card className="motion-card">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="tabular-price mt-2 font-editorial text-2xl font-semibold tracking-tight text-foreground">
        {typeof value === 'number' ? <AnimatedNumber value={value} format={formatValue} /> : value}
      </p>
      {hint && <p className="mt-2 text-xs leading-relaxed text-muted">{hint}</p>}
    </Card>
  );
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  type = 'button',
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}) {
  const variants = {
    primary: 'bg-ink text-on-ink hover:bg-ink-deep border-ink',
    secondary: 'bg-card text-ink hover:bg-surface border-line',
    danger: 'bg-[#8A3535] text-white hover:bg-[#702828] border-[#8A3535]',
    ghost: 'bg-transparent text-ink hover:bg-surface border-transparent',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`motion-button inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'field-control w-full';

export function DataTable({ children }: { children: ReactNode }) {
  return (
    <div className="motion-table overflow-x-auto rounded-2xl border border-line bg-card/80">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children }: { children: ReactNode }) {
  return (
    <th className="border-b border-line bg-surface/50 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
      {children}
    </th>
  );
}

export function Td({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <td className={`border-b border-line/70 px-4 py-3 align-top text-foreground ${className}`}>{children}</td>;
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <Card className="py-10 text-center">
      <p className="font-editorial text-xl text-ink">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{description}</p>}
    </Card>
  );
}

export function InlineAlert({ error, success }: { error?: string | null; success?: string | null }) {
  if (!error && !success) return null;
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`mb-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
        error
          ? 'border-[#D8CACA] bg-[#EEE3E1] text-[#8A3F3A]'
          : 'border-[#C3D8C7] bg-[#E5EFE6] text-[#2F5B3A]'
      }`}
    >
      {error ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
      <span>{error ?? success}</span>
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const mounted = useExitPresence(open);
  useDialogFocus(open && mounted, panelRef, onClose);

  if (!mounted) return null;
  return (
    <div
      aria-hidden={!open}
      inert={!open}
      className={`motion-backdrop fixed inset-0 z-50 flex items-center justify-center bg-graphite/50 p-4 ${open ? '' : 'motion-exit pointer-events-none'}`}
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`motion-dialog relative w-full max-w-lg rounded-2xl border border-line bg-card p-6 shadow-xl focus:outline-none ${open ? '' : 'motion-exit'}`}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-editorial text-2xl text-foreground">{title}</h2>
          <Button variant="ghost" onClick={onClose}>Tutup</Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function LoadingState({ label }: { label?: string } = {}) {
  return <p className="py-8 text-center text-sm text-muted">{label ?? 'Memuat data…'}</p>;
}
