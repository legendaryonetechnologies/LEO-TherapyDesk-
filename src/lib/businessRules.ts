import type {
  AppDatabase,
  InvoiceLineItem,
  SessionRecord,
  Therapist,
} from '@/types/domain';
import { minutesOverlap, round2, toMinutes } from './utils';

export interface SessionConflict {
  type: 'therapist_overlap' | 'client_overlap' | 'capacity_exceeded' | 'room_overlap';
  severity: 'error' | 'warning';
  message: string;
  conflictingSessionRef?: string;
}

export function detectSessionConflicts(
  candidate: {
    id?: string;
    date: string;
    startTime: string;
    durationMinutes: number;
    clientId: string;
    therapistId: string;
    roomLabel: string;
  },
  allSessions: SessionRecord[],
  therapists: Therapist[],
  options: { enableConflictCheck: boolean; enableCapacityCheck: boolean }
): SessionConflict[] {
  const conflicts: SessionConflict[] = [];
  const activeStatuses = new Set(['Scheduled', 'Confirmed', 'In Progress', 'Rescheduled', 'Completed']);
  const sameDay = allSessions.filter(
    (s) =>
      !s.archived &&
      s.id !== candidate.id &&
      s.date === candidate.date &&
      activeStatuses.has(s.stage)
  );

  const candStart = toMinutes(candidate.startTime);

  if (options.enableConflictCheck) {
    for (const s of sameDay) {
      if (s.stage === 'Completed' && s.date !== candidate.date) continue;
      const otherStart = toMinutes(s.startTime);
      if (minutesOverlap(candStart, candidate.durationMinutes, otherStart, s.durationMinutes)) {
        if (s.therapistId === candidate.therapistId) {
          conflicts.push({
            type: 'therapist_overlap',
            severity: 'error',
            message: `Therapist already booked (${s.refCode} at ${s.startTime}, ${s.durationMinutes} min).`,
            conflictingSessionRef: s.refCode,
          });
        }
        if (s.clientId === candidate.clientId) {
          conflicts.push({
            type: 'client_overlap',
            severity: 'error',
            message: `Client already has an overlapping session (${s.refCode} at ${s.startTime}).`,
            conflictingSessionRef: s.refCode,
          });
        }
        if (s.roomLabel && candidate.roomLabel && s.roomLabel === candidate.roomLabel) {
          conflicts.push({
            type: 'room_overlap',
            severity: 'warning',
            message: `Room "${s.roomLabel}" is also assigned to ${s.refCode} at ${s.startTime}.`,
            conflictingSessionRef: s.refCode,
          });
        }
      }
    }
  }

  if (options.enableCapacityCheck) {
    const therapist = therapists.find((t) => t.id === candidate.therapistId);
    if (therapist) {
      const countToday = sameDay.filter(
        (s) => s.therapistId === candidate.therapistId && s.stage !== 'Cancelled'
      ).length;
      if (countToday >= therapist.maxDailySessions) {
        conflicts.push({
          type: 'capacity_exceeded',
          severity: 'warning',
          message: `${therapist.name} has reached daily capacity (${countToday}/${therapist.maxDailySessions} sessions).`,
        });
      }
    }
  }

  return conflicts;
}

export function calculateInvoiceTotals(
  lineItems: InvoiceLineItem[],
  discountInr: number,
  taxPercent: number
): { subtotalInr: number; discountInr: number; taxInr: number; totalInr: number } {
  const subtotalInr = round2(
    lineItems.reduce((sum, item) => sum + round2(item.qty * item.unitPriceInr), 0)
  );
  const safeDiscount = Math.min(Math.max(0, round2(discountInr)), subtotalInr);
  const taxable = Math.max(0, round2(subtotalInr - safeDiscount));
  const safeTaxPercent = Math.min(Math.max(0, taxPercent), 100);
  const taxInr = round2((taxable * safeTaxPercent) / 100);
  const totalInr = round2(taxable + taxInr);
  return { subtotalInr, discountInr: safeDiscount, taxInr, totalInr };
}

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  summary?: {
    clients: number;
    therapists: number;
    services: number;
    assessments: number;
    sessions: number;
    progressRecords: number;
    packages: number;
    invoices: number;
  };
}

export function validateBackupDatabase(raw: unknown): BackupValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Backup file must be a valid JSON object.'] };
  }
  const db = raw as Partial<AppDatabase>;

  if (typeof db.schemaVersion !== 'number') {
    errors.push('Missing or invalid schemaVersion.');
  }
  const requiredArrays: (keyof AppDatabase)[] = [
    'clients',
    'therapists',
    'services',
    'assessments',
    'sessions',
    'progressRecords',
    'packages',
    'invoices',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(db[key])) {
      errors.push(`Missing required collection: "${key}".`);
    }
  }
  if (!db.settings || typeof db.settings !== 'object') {
    errors.push('Missing settings object.');
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const clientIds = new Set((db.clients ?? []).map((c) => c.id));
  const therapistIds = new Set((db.therapists ?? []).map((t) => t.id));
  const serviceIds = new Set((db.services ?? []).map((s) => s.id));
  const sessionIds = new Set((db.sessions ?? []).map((s) => s.id));

  for (const s of db.sessions ?? []) {
    if (!clientIds.has(s.clientId)) {
      errors.push(`Session ${s.refCode} references missing clientId "${s.clientId}".`);
    }
    if (!therapistIds.has(s.therapistId)) {
      errors.push(`Session ${s.refCode} references missing therapistId "${s.therapistId}".`);
    }
    if (!serviceIds.has(s.serviceId)) {
      errors.push(`Session ${s.refCode} references missing serviceId "${s.serviceId}".`);
    }
  }

  for (const a of db.assessments ?? []) {
    if (!clientIds.has(a.clientId)) {
      errors.push(`Assessment ${a.refCode} references missing clientId "${a.clientId}".`);
    }
    if (!therapistIds.has(a.therapistId)) {
      errors.push(`Assessment ${a.refCode} references missing therapistId "${a.therapistId}".`);
    }
  }

  for (const p of db.progressRecords ?? []) {
    if (!sessionIds.has(p.sessionId)) {
      errors.push(`Progress record ${p.refCode} references missing sessionId "${p.sessionId}".`);
    }
  }

  for (const inv of db.invoices ?? []) {
    if (!clientIds.has(inv.clientId)) {
      errors.push(`Invoice ${inv.refCode} references missing clientId "${inv.clientId}".`);
    }
  }

  return {
    valid: errors.length === 0,
    errors: errors.slice(0, 12),
    summary: {
      clients: (db.clients ?? []).length,
      therapists: (db.therapists ?? []).length,
      services: (db.services ?? []).length,
      assessments: (db.assessments ?? []).length,
      sessions: (db.sessions ?? []).length,
      progressRecords: (db.progressRecords ?? []).length,
      packages: (db.packages ?? []).length,
      invoices: (db.invoices ?? []).length,
    },
  };
}
