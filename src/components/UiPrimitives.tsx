import React, { useEffect } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw, Search, X } from 'lucide-react';

export function PaperCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`ct-paper rounded-2xl p-5 ${className}`}>{children}</div>;
}

export function GlassCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`ct-glass rounded-2xl p-5 ${className}`}>{children}</div>;
}

export function BentoCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`ct-paper ct-card-hover rounded-2xl p-5 ${className}`}>{children}</div>;
}

export function PrimaryButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`ct-btn-press ct-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`ct-btn-press ct-btn-secondary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function OutlineButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`ct-btn-press ct-btn-outline inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function TertiaryButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`ct-btn-press ct-btn-tertiary inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function DangerButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`ct-btn-press ct-btn-danger inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-[#0F172A] dark:text-slate-200"
      >
        {label}
        {required && <span className="ml-1 text-[#DC2626] dark:text-red-400">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-[#64748B] dark:text-slate-400">{hint}</p>}
      {error && <p className="text-xs font-medium text-[#DC2626] dark:text-red-400">{error}</p>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="ct-animate-fade-in flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/60 px-6 py-10 text-center dark:border-red-900/50 dark:bg-red-950/20"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-red-200 bg-white text-[#DC2626] dark:border-red-800/60 dark:bg-[var(--ct-surface)] dark:text-red-400">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="font-display text-base font-semibold text-[#111827] dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
        {description}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="ct-btn-press mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Try Again</span>
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ct-border)] bg-[var(--ct-surface)] px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] text-[var(--ct-muted)] dark:text-[var(--ct-accent)]">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="font-display text-base font-semibold text-[var(--ct-ink)]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--ct-muted)]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[var(--ct-border)] rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)]">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-5 py-4">
          <div className="h-4 w-28 animate-pulse rounded bg-slate-200/80 dark:bg-[var(--ct-surface-subtle)]" />
          <div className="h-4 flex-1 animate-pulse rounded bg-slate-100 dark:bg-[var(--ct-surface-subtle)]" />
          <div className="h-4 w-24 animate-pulse rounded bg-slate-200/80 dark:bg-[var(--ct-surface-subtle)]" />
          <div className="h-6 w-20 animate-pulse rounded bg-slate-100 dark:bg-[var(--ct-surface-subtle)]" />
        </div>
      ))}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="ct-animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ct-animate-scale-in ct-paper flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-2xl shadow-2xl sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--ct-border)] px-5 py-4">
          <h2 className="font-display text-base font-semibold text-[var(--ct-ink)]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ct-muted)] transition-colors hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 ct-safe-pb">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm leading-relaxed text-[#475569] dark:text-slate-300">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={`min-h-[38px] rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50 ${
            destructive
              ? 'bg-[#DC2626] hover:bg-red-700'
              : 'bg-[var(--ct-brand)] hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]'
          }`}
        >
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm text-[#475569] dark:border-[var(--ct-border)] dark:text-slate-400">
      <span className="font-mono text-xs tabular-nums">
        Page {page} of {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function SearchFilterBar({
  search,
  onSearchChange,
  placeholder = 'Search by complaint ID, title, or address...',
  children,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  placeholder?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="ct-paper flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ct-muted)]" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="ct-inset h-9 w-full rounded-xl border border-[var(--ct-border)] pl-9 pr-3 text-sm text-[var(--ct-ink)] placeholder:text-[var(--ct-muted)] focus:border-[var(--ct-accent)] focus:bg-[var(--ct-surface)] focus:outline-none"
        />
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
