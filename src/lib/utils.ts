import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';
import type { Invoice, SessionPackage } from '@/types/domain';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(safe);
}

export function formatDateSafe(dateStr?: string, fmt = 'dd MMM yyyy'): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, fmt);
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const parsed = parseISO(iso);
  if (!isValid(parsed)) return iso;
  return format(parsed, 'dd MMM yyyy, HH:mm');
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function nextRefCode(prefix: string, existingCodes: string[]): string {
  const year = new Date().getFullYear();
  const base = prefix.includes('{YYYY}') ? prefix.replace('{YYYY}', String(year)) : `${prefix}`;
  let maxNum = 0;
  for (const code of existingCodes) {
    const match = code.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const next = String(maxNum + 1).padStart(3, '0');
  return `${base}${next}`;
}

export function calcAssessmentPercentage(
  score: number | null | undefined,
  maxScore: number | null | undefined
): number | null {
  if (score === null || score === undefined || maxScore === null || maxScore === undefined) return null;
  if (!Number.isFinite(score) || !Number.isFinite(maxScore)) return null;
  if (maxScore <= 0 || score < 0 || score > maxScore) return null;
  return round2((score / maxScore) * 100);
}

export function getPackageRemaining(pkg: Pick<SessionPackage, 'purchasedSessions' | 'usedSessions'>): number {
  return Math.max(0, pkg.purchasedSessions - pkg.usedSessions);
}

export function getInvoicePaid(inv: Pick<Invoice, 'payments'>): number {
  return round2(
    inv.payments.filter((p) => !p.reversed).reduce((sum, p) => sum + p.amountInr, 0)
  );
}

export function getInvoiceBalance(inv: Pick<Invoice, 'totalInr' | 'payments' | 'status'>): number {
  if (inv.status === 'Voided' || inv.status === 'Reversed') return 0;
  return round2(Math.max(0, inv.totalInr - getInvoicePaid(inv)));
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((v) => parseInt(v, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesOverlap(startA: number, durA: number, startB: number, durB: number): boolean {
  const endA = startA + durA;
  const endB = startB + durB;
  return startA < endB && startB < endA;
}

export function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}
