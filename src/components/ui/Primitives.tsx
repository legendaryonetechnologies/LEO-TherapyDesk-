import React, { useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/store/useToastStore';

// --- Status Badge ---
const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',
  Granted: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',
  Approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',
  Completed: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',
  Present: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',
  Paid: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',
  Reviewed: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',
  'Simulated Sent': 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',

  Confirmed: 'bg-slateBlue-50 text-slateBlue-700 ring-1 ring-slateBlue-200 dark:bg-slateBlue-900/50 dark:text-slateBlue-200 dark:ring-slateBlue-700',
  Scheduled: 'bg-slateBlue-50 text-slateBlue-700 ring-1 ring-slateBlue-200 dark:bg-slateBlue-900/50 dark:text-slateBlue-200 dark:ring-slateBlue-700',
  Posted: 'bg-slateBlue-50 text-slateBlue-700 ring-1 ring-slateBlue-200 dark:bg-slateBlue-900/50 dark:text-slateBlue-200 dark:ring-slateBlue-700',
  Recorded: 'bg-slateBlue-50 text-slateBlue-700 ring-1 ring-slateBlue-200 dark:bg-slateBlue-900/50 dark:text-slateBlue-200 dark:ring-slateBlue-700',

  'In Progress': 'bg-lilac-100 text-lilac-800 ring-1 ring-lilac-200 dark:bg-lilac-950/60 dark:text-lilac-200 dark:ring-lilac-800',
  Submitted: 'bg-lilac-100 text-lilac-800 ring-1 ring-lilac-200 dark:bg-lilac-950/60 dark:text-lilac-200 dark:ring-lilac-800',
  Rescheduled: 'bg-lilac-100 text-lilac-800 ring-1 ring-lilac-200 dark:bg-lilac-950/60 dark:text-lilac-200 dark:ring-lilac-800',

  Pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',
  'Under Review': 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',
  'Revision Needed': 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',
  'Partially Paid': 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',
  'On Hold': 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',
  'On Leave': 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',
  Late: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',
  'Flagged for Discussion': 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',

  Rejected: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',
  Withdrawn: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',
  Expired: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',
  Cancelled: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',
  'No-Show': 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',
  Absent: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',
  Voided: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',
  Reversed: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',
  Exhausted: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800',

  Draft: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  Inactive: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  Archived: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700',
  Excused: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  Dismissed: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn('badge', STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200', className)}>
      {status}
    </span>
  );
}

// --- Modal ---
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Modal({ open, onClose, title, subtitle, size = 'md', children, footer }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const maxW = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slateBlue-950/50 p-4 backdrop-blur-[2px] no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={cn('card w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150', maxW)}>
        <div className="flex items-start justify-between gap-4 border-b border-lilac-200/70 dark:border-slateBlue-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slateBlue-900 dark:text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slateBlue-500 dark:text-slateBlue-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slateBlue-500 hover:bg-lilac-50 hover:text-slateBlue-800 dark:hover:bg-surface-darkSubtle"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-lilac-200/70 dark:border-slateBlue-800 bg-surface-subtle/60 dark:bg-surface-darkSubtle/40 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// --- Confirm Dialog ---
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={danger ? 'btn-danger' : 'btn-primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-slateBlue-700 dark:text-slateBlue-200 leading-relaxed">{message}</p>
    </Modal>
  );
}

// --- Empty State ---
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-lilac-300/80 dark:border-slateBlue-700 bg-lilac-50/30 dark:bg-surface-darkSubtle/30 px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-lilac-100 text-lilac-600 dark:bg-lilac-950/60 dark:text-lilac-300">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-slateBlue-500 dark:text-slateBlue-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// --- Page Header ---
export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl font-bold tracking-tight text-slateBlue-900 dark:text-white">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-0.5 text-sm text-slateBlue-500 dark:text-slateBlue-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// --- Demo Notice Banner ---
export function DemoBanner({ text }: { text: string }) {
  return (
    <div className="mb-4 flex items-center gap-2 rounded-lg border border-lilac-200 bg-lilac-50/80 px-3.5 py-2 text-xs text-lilac-900 dark:border-lilac-800/70 dark:bg-lilac-950/40 dark:text-lilac-200">
      <Info className="h-3.5 w-3.5 shrink-0 text-lilac-600 dark:text-lilac-300" />
      <span>{text}</span>
    </div>
  );
}

// --- Toast Container ---
export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] no-print">
      {toasts.map((t) => {
        const Icon =
          t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : t.type === 'warning' ? AlertTriangle : Info;
        const color =
          t.type === 'success'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
            : t.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
              : t.type === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100'
                : 'border-slateBlue-200 bg-white text-slateBlue-900 dark:border-slateBlue-700 dark:bg-surface-darkCard dark:text-slateBlue-100';
        return (
          <div
            key={t.id}
            className={cn('flex items-start gap-2.5 rounded-xl border p-3 shadow-soft', color)}
            role="status"
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold">{t.title}</p>
              {t.message && <p className="mt-0.5 text-xs opacity-85">{t.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

// --- Official Logo with Accessible Fallback ---
export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const [imgError, setImgError] = React.useState(false);
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {!imgError ? (
        <img
          src="/logo.png"
          alt="Legendary One logo"
          onError={() => setImgError(true)}
          className="h-8 w-8 shrink-0 rounded-lg object-contain bg-white p-0.5 ring-1 ring-lilac-200/80 dark:ring-slateBlue-700"
        />
      ) : (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-lilac-600 to-slateBlue-600 text-xs font-bold text-white shadow-sm">
          LO
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-bold tracking-tight text-slateBlue-900 dark:text-white">
            LEO TherapyDesk
          </div>
          <div className="truncate text-[10px] font-medium text-lilac-600 dark:text-lilac-300">
            Powered by Legendary One
          </div>
        </div>
      )}
    </div>
  );
}
