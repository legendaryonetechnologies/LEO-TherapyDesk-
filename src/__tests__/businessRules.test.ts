import { describe, it, expect } from 'vitest';
import {
  calcAssessmentPercentage,
  getInvoiceBalance,
  getInvoicePaid,
  getPackageRemaining,
} from '../lib/utils';
import {
  calculateInvoiceTotals,
  detectSessionConflicts,
  validateBackupDatabase,
} from '../lib/businessRules';
import { createSeedDatabase } from '../data/seedData';

describe('LEO TherapyDesk domain rules', () => {
  it('calculates raw assessment percentages only when bounds are valid', () => {
    expect(calcAssessmentPercentage(18, 25)).toBe(72);
    expect(calcAssessmentPercentage(0, 20)).toBe(0);
    expect(calcAssessmentPercentage(20, 20)).toBe(100);
    expect(calcAssessmentPercentage(26, 25)).toBeNull();
    expect(calcAssessmentPercentage(-1, 25)).toBeNull();
    expect(calcAssessmentPercentage(10, 0)).toBeNull();
    expect(calcAssessmentPercentage(null, 25)).toBeNull();
  });

  it('computes package remaining credits without going negative', () => {
    expect(getPackageRemaining({ purchasedSessions: 8, usedSessions: 3 })).toBe(5);
    expect(getPackageRemaining({ purchasedSessions: 4, usedSessions: 4 })).toBe(0);
    expect(getPackageRemaining({ purchasedSessions: 4, usedSessions: 6 })).toBe(0);
  });

  it('computes invoice totals, discounts, tax and non-reversed payments', () => {
    const totals = calculateInvoiceTotals(
      [{ id: '1', description: 'Pack', qty: 2, unitPriceInr: 1200, amountInr: 2400 }],
      400,
      10
    );
    expect(totals).toEqual({
      subtotalInr: 2400,
      discountInr: 400,
      taxInr: 200,
      totalInr: 2200,
    });

    const mockInv = {
      totalInr: 2200,
      status: 'Partially Paid' as const,
      payments: [
        { id: 'p1', refCode: 'P1', date: '2026-12-01', amountInr: 1000, method: 'UPI (Demo)' as const, referenceNote: '', reversed: false, createdAt: '' },
        { id: 'p2', refCode: 'P2', date: '2026-12-02', amountInr: 500, method: 'Cash (Demo)' as const, referenceNote: '', reversed: true, createdAt: '' },
      ],
    };
    expect(getInvoicePaid(mockInv)).toBe(1000);
    expect(getInvoiceBalance(mockInv)).toBe(1200);
  });

  it('detects overlapping therapist and client session conflicts', () => {
    const db = createSeedDatabase();
    const first = db.sessions.find((s) => s.stage === 'Confirmed')!;
    const conflicts = detectSessionConflicts(
      {
        date: first.date,
        startTime: first.startTime,
        durationMinutes: 45,
        clientId: first.clientId,
        therapistId: first.therapistId,
        roomLabel: first.roomLabel,
      },
      db.sessions,
      db.therapists,
      { enableConflictCheck: true, enableCapacityCheck: true }
    );
    expect(conflicts.some((c) => c.type === 'therapist_overlap' && c.severity === 'error')).toBe(true);
    expect(conflicts.some((c) => c.type === 'client_overlap' && c.severity === 'error')).toBe(true);

    const noConflict = detectSessionConflicts(
      {
        date: '2027-02-15',
        startTime: '11:00',
        durationMinutes: 45,
        clientId: first.clientId,
        therapistId: first.therapistId,
        roomLabel: 'Room D — Quiet Desk',
      },
      db.sessions,
      db.therapists,
      { enableConflictCheck: true, enableCapacityCheck: true }
    );
    expect(noConflict).toHaveLength(0);
  });

  it('validates backup databases and rejects broken foreign keys', () => {
    const seed = createSeedDatabase();
    expect(validateBackupDatabase(seed).valid).toBe(true);

    const broken = {
      ...seed,
      sessions: [{ ...seed.sessions[0], clientId: 'missing_client_id' }],
    };
    const result = validateBackupDatabase(broken);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('missing clientId'))).toBe(true);
    expect(validateBackupDatabase(null).valid).toBe(false);
  });
});
