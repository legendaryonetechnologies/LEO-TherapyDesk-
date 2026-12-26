import { create } from 'zustand';
import { createSeedDatabase, SCHEMA_VERSION } from '@/data/seedData';
import { calculateInvoiceTotals, detectSessionConflicts, validateBackupDatabase } from '@/lib/businessRules';
import { getRoleMeta } from '@/lib/permissions';
import { getInvoicePaid, getPackageRemaining, makeId, nextRefCode, round2, todayIso } from '@/lib/utils';
import type {
  ActivityLog,
  AppDatabase,
  AssessmentRecord,
  AssessmentReviewStatus,
  AttendanceStatus,
  Client,
  CommentNote,
  Invoice,
  InvoiceLineItem,
  PaymentMethod,
  PracticeSettings,
  ProgressRecord,
  ProgressReviewStatus,
  ReminderChannel,
  ReminderLog,
  RevisionEntry,
  SessionPackage,
  SessionRecord,
  SessionStage,
  Therapist,
  TherapyService,
  UserRole,
} from '@/types/domain';

const STORAGE_KEY = 'leo_therapydesk_db_v1';

function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedDatabase();
    const parsed = JSON.parse(raw) as AppDatabase;
    const validation = validateBackupDatabase(parsed);
    if (!validation.valid) return createSeedDatabase();
    return {
      ...createSeedDatabase(),
      ...parsed,
      schemaVersion: SCHEMA_VERSION,
    };
  } catch {
    return createSeedDatabase();
  }
}

function saveDatabase(db: AppDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.warn('Failed to persist LEO TherapyDesk database:', err);
  }
}

function makeActivity(
  role: UserRole,
  action: string,
  entityType: string,
  entityId: string,
  entityRef: string,
  summary: string
): ActivityLog {
  const meta = getRoleMeta(role);
  return {
    id: makeId('act'),
    timestamp: new Date().toISOString(),
    actorRole: role,
    actorName: meta.actorName,
    action,
    entityType,
    entityId,
    entityRef,
    summary,
  };
}

function makeRevision(role: UserRole, summary: string): RevisionEntry {
  const meta = getRoleMeta(role);
  return {
    id: makeId('rev'),
    timestamp: new Date().toISOString(),
    actorName: meta.actorName,
    actorRole: role,
    summary,
  };
}

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AppStore extends AppDatabase {
  // System
  setRole: (role: UserRole) => void;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  updateSettings: (patch: Partial<PracticeSettings>) => void;
  resetDemoData: () => void;
  restoreBackup: (raw: unknown) => ActionResult;
  exportBackupJson: () => string;

  // Clients
  addClient: (input: Omit<Client, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'revisions'> & { refCode?: string }) => ActionResult<Client>;
  updateClient: (id: string, patch: Partial<Client>, note?: string) => ActionResult;
  archiveClient: (id: string, restore?: boolean) => ActionResult;

  // Therapists
  addTherapist: (input: Omit<Therapist, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'revisions'>) => ActionResult<Therapist>;
  updateTherapist: (id: string, patch: Partial<Therapist>) => ActionResult;
  archiveTherapist: (id: string, restore?: boolean) => ActionResult;

  // Services
  addService: (input: Omit<TherapyService, 'id' | 'refCode' | 'createdAt' | 'updatedAt'>) => ActionResult<TherapyService>;
  updateService: (id: string, patch: Partial<TherapyService>) => ActionResult;
  archiveService: (id: string, restore?: boolean) => ActionResult;

  // Assessments
  addAssessment: (input: Omit<AssessmentRecord, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'revisions' | 'archived'>) => ActionResult<AssessmentRecord>;
  updateAssessment: (id: string, patch: Partial<AssessmentRecord>, note?: string) => ActionResult;
  reviewAssessment: (id: string, status: AssessmentReviewStatus, reviewNote: string) => ActionResult;
  archiveAssessment: (id: string, restore?: boolean) => ActionResult;

  // Sessions
  addSession: (
    input: {
      clientId: string;
      therapistId: string;
      serviceId: string;
      packageId?: string;
      date: string;
      startTime: string;
      durationMinutes: number;
      visitCount: number;
      roomLabel: string;
      stage?: SessionStage;
      attendance?: AttendanceStatus;
      cancellationNote?: string;
    },
    allowWarnings?: boolean
  ) => ActionResult<SessionRecord>;
  updateSession: (id: string, patch: Partial<SessionRecord>, note?: string) => ActionResult;
  completeSession: (id: string, attendance: 'Present' | 'Late') => ActionResult;
  cancelSession: (id: string, reason: string, stage?: 'Cancelled' | 'No-Show') => ActionResult;
  rescheduleSession: (id: string, newDate: string, newTime: string, roomLabel: string, reason: string) => ActionResult;

  // Progress
  addProgress: (input: Omit<ProgressRecord, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'revisions' | 'archived'>) => ActionResult<ProgressRecord>;
  updateProgress: (id: string, patch: Partial<ProgressRecord>) => ActionResult;
  reviewProgress: (id: string, status: ProgressReviewStatus) => ActionResult;

  // Packages
  addPackage: (
    input: {
      clientId: string;
      serviceId: string;
      packageName: string;
      purchasedSessions: number;
      feeInr: number;
      discountInr: number;
      startDate: string;
      expiryDate: string;
      notes?: string;
      autoCreateInvoice?: boolean;
    }
  ) => ActionResult<{ pkg: SessionPackage; invoice?: Invoice }>;
  updatePackage: (id: string, patch: Partial<SessionPackage>) => ActionResult;

  // Invoices & Payments
  addInvoice: (input: {
    clientId: string;
    packageId?: string;
    issueDate: string;
    dueDate: string;
    lineItems: InvoiceLineItem[];
    discountInr: number;
    taxPercent: number;
    notes: string;
    status?: 'Draft' | 'Posted';
  }) => ActionResult<Invoice>;
  postInvoice: (id: string) => ActionResult;
  voidInvoice: (id: string, reason: string) => ActionResult;
  recordPayment: (
    invoiceId: string,
    input: { amountInr: number; date: string; method: PaymentMethod; referenceNote: string }
  ) => ActionResult;
  reversePayment: (invoiceId: string, paymentId: string, reason: string) => ActionResult;

  // Reminders & Comments
  addReminder: (input: {
    clientId: string;
    relatedType: ReminderLog['relatedType'];
    relatedId: string;
    relatedRef: string;
    channel: ReminderChannel;
    message: string;
    scheduledDate: string;
  }) => ActionResult<ReminderLog>;
  updateReminderStatus: (id: string, status: ReminderLog['status']) => void;
  addComment: (entityType: CommentNote['entityType'], entityId: string, text: string) => void;
}

const initialDb = loadDatabase();

function extractDb(state: AppStore): AppDatabase {
  return {
    schemaVersion: SCHEMA_VERSION,
    activeRole: state.activeRole,
    theme: state.theme,
    clients: state.clients,
    therapists: state.therapists,
    services: state.services,
    assessments: state.assessments,
    sessions: state.sessions,
    progressRecords: state.progressRecords,
    packages: state.packages,
    invoices: state.invoices,
    reminders: state.reminders,
    comments: state.comments,
    activities: state.activities,
    settings: state.settings,
  };
}

export const useAppStore = create<AppStore>((set, get) => {
  const commit = (updater: (s: AppStore) => Partial<AppStore>) => {
    set((state) => {
      const patch = updater(state);
      const next = { ...state, ...patch };
      saveDatabase(extractDb(next));
      return patch;
    });
  };

  return {
    ...initialDb,

    setRole: (role) => {
      commit((s) => ({
        activeRole: role,
        activities: [
          makeActivity(role, 'Role Switch', 'Session', role, role.toUpperCase(), `Switched demo role to ${getRoleMeta(role).label}.`),
          ...s.activities.slice(0, 149),
        ],
      }));
    },

    toggleTheme: () => {
      const next = get().theme === 'light' ? 'dark' : 'light';
      commit(() => ({ theme: next }));
    },

    setTheme: (theme) => {
      commit(() => ({ theme }));
    },

    updateSettings: (patch) => {
      commit((s) => ({
        settings: { ...s.settings, ...patch },
        activities: [
          makeActivity(s.activeRole, 'Settings', 'Settings', 'settings', 'SETTINGS', 'Updated practice configuration settings.'),
          ...s.activities.slice(0, 149),
        ],
      }));
    },

    resetDemoData: () => {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      set({ ...seed });
    },

    restoreBackup: (raw) => {
      const check = validateBackupDatabase(raw);
      if (!check.valid) {
        return { ok: false, error: check.errors.join(' ') };
      }
      const nextDb = raw as AppDatabase;
      const merged: AppDatabase = {
        ...createSeedDatabase(),
        ...nextDb,
        schemaVersion: SCHEMA_VERSION,
      };
      saveDatabase(merged);
      set({ ...merged });
      return { ok: true };
    },

    exportBackupJson: () => {
      return JSON.stringify(extractDb(get()), null, 2);
    },

    // --- CLIENTS ---
    addClient: (input) => {
      const s = get();
      const refCode = input.refCode?.trim() || nextRefCode(s.settings.numbering.client, s.clients.map((c) => c.refCode));
      if (s.clients.some((c) => c.refCode.toLowerCase() === refCode.toLowerCase())) {
        return { ok: false, error: `Reference code "${refCode}" already exists.` };
      }
      const now = new Date().toISOString();
      const client: Client = {
        ...input,
        id: makeId('cl'),
        refCode,
        createdAt: now,
        updatedAt: now,
        revisions: [makeRevision(s.activeRole, 'Created synthetic client & guardian profile.')],
      };
      commit((st) => ({
        clients: [client, ...st.clients],
        activities: [
          makeActivity(st.activeRole, 'Create', 'Client', client.id, client.refCode, `Registered client alias ${client.clientAlias}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: client };
    },

    updateClient: (id, patch, note = 'Updated profile details.') => {
      const s = get();
      const target = s.clients.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Client not found.' };
      if (patch.refCode && s.clients.some((c) => c.id !== id && c.refCode === patch.refCode)) {
        return { ok: false, error: `Reference code "${patch.refCode}" already exists.` };
      }
      const now = new Date().toISOString();
      commit((st) => ({
        clients: st.clients.map((c) =>
          c.id === id
            ? { ...c, ...patch, updatedAt: now, revisions: [makeRevision(st.activeRole, note), ...c.revisions] }
            : c
        ),
        activities: [
          makeActivity(st.activeRole, 'Update', 'Client', target.id, target.refCode, `Updated ${target.clientAlias}: ${note}`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    archiveClient: (id, restore = false) => {
      const target = get().clients.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Client not found.' };
      const status = restore ? 'Active' : 'Archived';
      return get().updateClient(id, { status }, restore ? 'Restored client profile.' : 'Archived client profile.');
    },

    // --- THERAPISTS ---
    addTherapist: (input) => {
      const s = get();
      const refCode = nextRefCode(s.settings.numbering.therapist, s.therapists.map((t) => t.refCode));
      const now = new Date().toISOString();
      const therapist: Therapist = {
        ...input,
        id: makeId('th'),
        refCode,
        createdAt: now,
        updatedAt: now,
        revisions: [makeRevision(s.activeRole, 'Added therapist profile.')],
      };
      commit((st) => ({
        therapists: [...st.therapists, therapist],
        activities: [
          makeActivity(st.activeRole, 'Create', 'Therapist', therapist.id, therapist.refCode, `Added therapist ${therapist.name}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: therapist };
    },

    updateTherapist: (id, patch) => {
      const target = get().therapists.find((t) => t.id === id);
      if (!target) return { ok: false, error: 'Therapist not found.' };
      const now = new Date().toISOString();
      commit((st) => ({
        therapists: st.therapists.map((t) =>
          t.id === id
            ? { ...t, ...patch, updatedAt: now, revisions: [makeRevision(st.activeRole, 'Updated therapist setup.'), ...t.revisions] }
            : t
        ),
        activities: [
          makeActivity(st.activeRole, 'Update', 'Therapist', target.id, target.refCode, `Updated therapist ${target.name}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    archiveTherapist: (id, restore = false) => {
      return get().updateTherapist(id, { status: restore ? 'Active' : 'Archived' });
    },

    // --- SERVICES ---
    addService: (input) => {
      const s = get();
      const refCode = nextRefCode(s.settings.numbering.service, s.services.map((sv) => sv.refCode));
      const now = new Date().toISOString();
      const service: TherapyService = {
        ...input,
        id: makeId('sv'),
        refCode,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        services: [...st.services, service],
        activities: [
          makeActivity(st.activeRole, 'Create', 'Service', service.id, service.refCode, `Added service ${service.name}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: service };
    },

    updateService: (id, patch) => {
      const target = get().services.find((sv) => sv.id === id);
      if (!target) return { ok: false, error: 'Service not found.' };
      commit((st) => ({
        services: st.services.map((sv) =>
          sv.id === id ? { ...sv, ...patch, updatedAt: new Date().toISOString() } : sv
        ),
        activities: [
          makeActivity(st.activeRole, 'Update', 'Service', target.id, target.refCode, `Updated service ${target.name}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    archiveService: (id, restore = false) => {
      return get().updateService(id, { status: restore ? 'Active' : 'Archived' });
    },

    // --- ASSESSMENTS ---
    addAssessment: (input) => {
      const s = get();
      if (input.enteredScore !== null && input.maxScore !== null) {
        if (input.maxScore <= 0) return { ok: false, error: 'Maximum score must be greater than 0.' };
        if (input.enteredScore < 0 || input.enteredScore > input.maxScore) {
          return { ok: false, error: 'Entered score must be between 0 and maximum score.' };
        }
      }
      const refCode = nextRefCode(s.settings.numbering.assessment, s.assessments.map((a) => a.refCode));
      const now = new Date().toISOString();
      const rec: AssessmentRecord = {
        ...input,
        id: makeId('as'),
        refCode,
        archived: false,
        createdAt: now,
        updatedAt: now,
        revisions: [makeRevision(s.activeRole, 'Created assessment record (non-diagnostic).')],
      };
      commit((st) => ({
        assessments: [rec, ...st.assessments],
        activities: [
          makeActivity(st.activeRole, 'Create', 'Assessment', rec.id, rec.refCode, `Logged ${rec.assessmentLabel}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: rec };
    },

    updateAssessment: (id, patch, note = 'Updated assessment fields.') => {
      const s = get();
      const target = s.assessments.find((a) => a.id === id);
      if (!target) return { ok: false, error: 'Assessment not found.' };
      const score = patch.enteredScore !== undefined ? patch.enteredScore : target.enteredScore;
      const maxScore = patch.maxScore !== undefined ? patch.maxScore : target.maxScore;
      if (score !== null && maxScore !== null) {
        if (maxScore <= 0) return { ok: false, error: 'Maximum score must be greater than 0.' };
        if (score < 0 || score > maxScore) {
          return { ok: false, error: 'Entered score must be between 0 and maximum score.' };
        }
      }
      commit((st) => ({
        assessments: st.assessments.map((a) =>
          a.id === id
            ? { ...a, ...patch, updatedAt: new Date().toISOString(), revisions: [makeRevision(st.activeRole, note), ...a.revisions] }
            : a
        ),
        activities: [
          makeActivity(st.activeRole, 'Update', 'Assessment', target.id, target.refCode, `${note}`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    reviewAssessment: (id, status, reviewNote) => {
      const target = get().assessments.find((a) => a.id === id);
      if (!target) return { ok: false, error: 'Assessment not found.' };
      const roleMeta = getRoleMeta(get().activeRole);
      return get().updateAssessment(
        id,
        { reviewStatus: status, reviewNote, reviewerId: target.reviewerId || roleMeta.actorName },
        `Review status set to ${status}.`
      );
    },

    archiveAssessment: (id, restore = false) => {
      return get().updateAssessment(id, { archived: !restore }, restore ? 'Restored assessment.' : 'Archived assessment.');
    },

    // --- SESSIONS ---
    addSession: (input, allowWarnings = true) => {
      const s = get();
      const client = s.clients.find((c) => c.id === input.clientId);
      const service = s.services.find((sv) => sv.id === input.serviceId);
      if (!client) return { ok: false, error: 'Please select a valid client.' };
      if (!service) return { ok: false, error: 'Please select a valid service.' };

      if (s.settings.requireConsentForSession && client.consentStatus === 'Withdrawn') {
        return { ok: false, error: 'Cannot book session: client consent status is Withdrawn.' };
      }

      if (input.packageId) {
        const pkg = s.packages.find((p) => p.id === input.packageId);
        if (!pkg) return { ok: false, error: 'Selected package not found.' };
        if (getPackageRemaining(pkg) <= 0) {
          return { ok: false, error: `Selected package ${pkg.refCode} has 0 remaining sessions.` };
        }
      }

      const conflicts = detectSessionConflicts(input, s.sessions, s.therapists, {
        enableConflictCheck: s.settings.enableConflictCheck,
        enableCapacityCheck: s.settings.enableCapacityCheck,
      });
      const hardError = conflicts.find((c) => c.severity === 'error');
      if (hardError) {
        return { ok: false, error: hardError.message };
      }
      if (!allowWarnings && conflicts.length > 0) {
        return { ok: false, error: conflicts[0].message };
      }

      const refCode = nextRefCode(s.settings.numbering.session, s.sessions.map((ss) => ss.refCode));
      const now = new Date().toISOString();
      const session: SessionRecord = {
        id: makeId('ss'),
        refCode,
        clientId: input.clientId,
        therapistId: input.therapistId,
        serviceId: input.serviceId,
        packageId: input.packageId || undefined,
        date: input.date,
        startTime: input.startTime,
        durationMinutes: input.durationMinutes,
        visitCount: Math.max(0, input.visitCount),
        stage: input.stage ?? 'Scheduled',
        attendance: input.attendance ?? 'Pending',
        cancellationNote: input.cancellationNote ?? '',
        roomLabel: input.roomLabel,
        serviceNameSnapshot: service.name,
        servicePriceSnapshot: service.priceInr,
        packageRedeemed: false,
        archived: false,
        createdAt: now,
        updatedAt: now,
        revisions: [makeRevision(s.activeRole, `Scheduled ${service.name} on ${input.date} at ${input.startTime}.`)],
      };

      commit((st) => ({
        sessions: [session, ...st.sessions],
        activities: [
          makeActivity(st.activeRole, 'Book', 'Session', session.id, session.refCode, `Booked ${client.clientAlias} for ${input.date} ${input.startTime}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: session };
    },

    updateSession: (id, patch, note = 'Updated session record.') => {
      const s = get();
      const target = s.sessions.find((ss) => ss.id === id);
      if (!target) return { ok: false, error: 'Session not found.' };
      commit((st) => ({
        sessions: st.sessions.map((ss) =>
          ss.id === id
            ? { ...ss, ...patch, updatedAt: new Date().toISOString(), revisions: [makeRevision(st.activeRole, note), ...ss.revisions] }
            : ss
        ),
        activities: [
          makeActivity(st.activeRole, 'Update', 'Session', target.id, target.refCode, note),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    completeSession: (id, attendance) => {
      const s = get();
      const session = s.sessions.find((ss) => ss.id === id);
      if (!session) return { ok: false, error: 'Session not found.' };
      if (session.stage === 'Completed' && session.packageRedeemed) {
        return { ok: false, error: 'Session is already completed and redeemed.' };
      }

      const now = new Date().toISOString();
      let updatedPackages = s.packages;
      let didRedeem = session.packageRedeemed;
      let redeemNote = `Marked session Completed (${attendance}).`;

      if (session.packageId && !session.packageRedeemed) {
        const pkg = s.packages.find((p) => p.id === session.packageId);
        if (pkg) {
          const remaining = getPackageRemaining(pkg);
          if (remaining <= 0) {
            return { ok: false, error: `Cannot redeem credit: package ${pkg.refCode} has 0 sessions remaining.` };
          }
          const nextUsed = pkg.usedSessions + 1;
          const nextStatus = nextUsed >= pkg.purchasedSessions ? 'Exhausted' : pkg.status;
          didRedeem = true;
          redeemNote = `Completed (${attendance}) and redeemed 1 credit from ${pkg.refCode}.`;
          updatedPackages = s.packages.map((p) =>
            p.id === pkg.id
              ? {
                  ...p,
                  usedSessions: nextUsed,
                  status: nextStatus,
                  updatedAt: now,
                  redemptionLog: [
                    {
                      id: makeId('rd'),
                      sessionId: session.id,
                      sessionRef: session.refCode,
                      date: session.date,
                      delta: 1,
                      note: `Redeemed on documented completion (${attendance})`,
                      timestamp: now,
                    },
                    ...p.redemptionLog,
                  ],
                }
              : p
          );
        }
      }

      commit((st) => ({
        packages: updatedPackages,
        sessions: st.sessions.map((ss) =>
          ss.id === id
            ? {
                ...ss,
                stage: 'Completed',
                attendance,
                packageRedeemed: didRedeem,
                updatedAt: now,
                revisions: [makeRevision(st.activeRole, redeemNote), ...ss.revisions],
              }
            : ss
        ),
        activities: [
          makeActivity(st.activeRole, 'Complete', 'Session', session.id, session.refCode, redeemNote),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    cancelSession: (id, reason, stage = 'Cancelled') => {
      const s = get();
      const session = s.sessions.find((ss) => ss.id === id);
      if (!session) return { ok: false, error: 'Session not found.' };
      const now = new Date().toISOString();

      let updatedPackages = s.packages;
      let reversedNote = `${stage}: ${reason}`;
      if (session.packageRedeemed && session.packageId) {
        updatedPackages = s.packages.map((p) => {
          if (p.id !== session.packageId) return p;
          const nextUsed = Math.max(0, p.usedSessions - 1);
          const nextStatus = p.status === 'Exhausted' && nextUsed < p.purchasedSessions ? 'Active' : p.status;
          return {
            ...p,
            usedSessions: nextUsed,
            status: nextStatus,
            updatedAt: now,
            redemptionLog: [
              {
                id: makeId('rd'),
                sessionId: session.id,
                sessionRef: session.refCode,
                date: todayIso(),
                delta: -1,
                note: `Credit reversed due to ${stage}: ${reason}`,
                timestamp: now,
              },
              ...p.redemptionLog,
            ],
          };
        });
        reversedNote += ' (1 package credit reversed)';
      }

      commit((st) => ({
        packages: updatedPackages,
        sessions: st.sessions.map((ss) =>
          ss.id === id
            ? {
                ...ss,
                stage,
                attendance: stage === 'No-Show' ? 'Absent' : 'Excused',
                cancellationNote: reason,
                packageRedeemed: false,
                updatedAt: now,
                revisions: [makeRevision(st.activeRole, reversedNote), ...ss.revisions],
              }
            : ss
        ),
        activities: [
          makeActivity(st.activeRole, stage, 'Session', session.id, session.refCode, reversedNote),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    rescheduleSession: (id, newDate, newTime, roomLabel, reason) => {
      const s = get();
      const session = s.sessions.find((ss) => ss.id === id);
      if (!session) return { ok: false, error: 'Session not found.' };
      const conflicts = detectSessionConflicts(
        {
          id: session.id,
          date: newDate,
          startTime: newTime,
          durationMinutes: session.durationMinutes,
          clientId: session.clientId,
          therapistId: session.therapistId,
          roomLabel,
        },
        s.sessions,
        s.therapists,
        {
          enableConflictCheck: s.settings.enableConflictCheck,
          enableCapacityCheck: s.settings.enableCapacityCheck,
        }
      );
      const hardError = conflicts.find((c) => c.severity === 'error');
      if (hardError) return { ok: false, error: hardError.message };

      return get().updateSession(
        id,
        { date: newDate, startTime: newTime, roomLabel, stage: 'Rescheduled', cancellationNote: reason },
        `Rescheduled from ${session.date} ${session.startTime} to ${newDate} ${newTime}. ${reason}`
      );
    },

    // --- PROGRESS ---
    addProgress: (input) => {
      const s = get();
      const refCode = nextRefCode(s.settings.numbering.progress, s.progressRecords.map((p) => p.refCode));
      const now = new Date().toISOString();
      const rec: ProgressRecord = {
        ...input,
        id: makeId('pr'),
        refCode,
        archived: false,
        createdAt: now,
        updatedAt: now,
        revisions: [makeRevision(s.activeRole, `Recorded ${input.goalLabel} (${input.recordedMeasure} ${input.unit}).`)],
      };
      commit((st) => ({
        progressRecords: [rec, ...st.progressRecords],
        activities: [
          makeActivity(st.activeRole, 'Record', 'Progress', rec.id, rec.refCode, `Logged ${rec.goalLabel}: ${rec.recordedMeasure} ${rec.unit}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: rec };
    },

    updateProgress: (id, patch) => {
      const target = get().progressRecords.find((p) => p.id === id);
      if (!target) return { ok: false, error: 'Progress record not found.' };
      commit((st) => ({
        progressRecords: st.progressRecords.map((p) =>
          p.id === id
            ? { ...p, ...patch, updatedAt: new Date().toISOString(), revisions: [makeRevision(st.activeRole, 'Updated progress observation.'), ...p.revisions] }
            : p
        ),
        activities: [
          makeActivity(st.activeRole, 'Update', 'Progress', target.id, target.refCode, `Updated progress record ${target.refCode}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    reviewProgress: (id, status) => {
      return get().updateProgress(id, { reviewStatus: status });
    },

    // --- PACKAGES ---
    addPackage: (input) => {
      const s = get();
      if (input.purchasedSessions <= 0) {
        return { ok: false, error: 'Purchased sessions must be at least 1.' };
      }
      if (input.feeInr < 0 || input.discountInr < 0) {
        return { ok: false, error: 'Fee and discount cannot be negative.' };
      }
      if (input.discountInr > input.feeInr) {
        return { ok: false, error: 'Discount cannot exceed package fee.' };
      }
      const refCode = nextRefCode(s.settings.numbering.package, s.packages.map((p) => p.refCode));
      const now = new Date().toISOString();
      const pkg: SessionPackage = {
        id: makeId('pk'),
        refCode,
        clientId: input.clientId,
        serviceId: input.serviceId,
        packageName: input.packageName,
        purchasedSessions: input.purchasedSessions,
        usedSessions: 0,
        feeInr: round2(input.feeInr),
        discountInr: round2(input.discountInr),
        currency: s.settings.currency,
        startDate: input.startDate,
        expiryDate: input.expiryDate,
        status: 'Active',
        redemptionLog: [],
        notes: input.notes ?? '',
        createdAt: now,
        updatedAt: now,
        revisions: [makeRevision(s.activeRole, `Created prepaid package with ${input.purchasedSessions} sessions.`)],
      };

      let createdInvoice: Invoice | undefined;
      let nextInvoices = s.invoices;
      if (input.autoCreateInvoice) {
        const invRef = nextRefCode(s.settings.numbering.invoice, s.invoices.map((i) => i.refCode));
        const lineItems: InvoiceLineItem[] = [
          {
            id: makeId('li'),
            description: `${pkg.packageName} (${pkg.refCode})`,
            qty: 1,
            unitPriceInr: pkg.feeInr,
            amountInr: pkg.feeInr,
          },
        ];
        const totals = calculateInvoiceTotals(lineItems, pkg.discountInr, s.settings.demoTaxPercent);
        createdInvoice = {
          id: makeId('inv'),
          refCode: invRef,
          clientId: pkg.clientId,
          packageId: pkg.id,
          issueDate: input.startDate,
          dueDate: input.startDate,
          currency: s.settings.currency,
          lineItems,
          subtotalInr: totals.subtotalInr,
          discountInr: totals.discountInr,
          taxPercent: s.settings.demoTaxPercent,
          taxInr: totals.taxInr,
          totalInr: totals.totalInr,
          status: 'Posted',
          notes: `Auto-generated from package ${pkg.refCode} (DEMO).`,
          payments: [],
          createdAt: now,
          updatedAt: now,
          revisions: [makeRevision(s.activeRole, `Posted invoice from package ${pkg.refCode}.`)],
        };
        nextInvoices = [createdInvoice, ...s.invoices];
      }

      commit((st) => ({
        packages: [pkg, ...st.packages],
        invoices: nextInvoices,
        activities: [
          makeActivity(st.activeRole, 'Create', 'Package', pkg.id, pkg.refCode, `Issued ${pkg.packageName} (${pkg.purchasedSessions} sessions)${createdInvoice ? ` & ${createdInvoice.refCode}` : ''}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: { pkg, invoice: createdInvoice } };
    },

    updatePackage: (id, patch) => {
      const target = get().packages.find((p) => p.id === id);
      if (!target) return { ok: false, error: 'Package not found.' };
      commit((st) => ({
        packages: st.packages.map((p) =>
          p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
        ),
        activities: [
          makeActivity(st.activeRole, 'Update', 'Package', target.id, target.refCode, `Updated package ${target.refCode}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    // --- INVOICES ---
    addInvoice: (input) => {
      const s = get();
      if (input.lineItems.length === 0) return { ok: false, error: 'Add at least one line item.' };
      const totals = calculateInvoiceTotals(input.lineItems, input.discountInr, input.taxPercent);
      const refCode = nextRefCode(s.settings.numbering.invoice, s.invoices.map((i) => i.refCode));
      const now = new Date().toISOString();
      const inv: Invoice = {
        id: makeId('inv'),
        refCode,
        clientId: input.clientId,
        packageId: input.packageId,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        currency: s.settings.currency,
        lineItems: input.lineItems,
        subtotalInr: totals.subtotalInr,
        discountInr: totals.discountInr,
        taxPercent: input.taxPercent,
        taxInr: totals.taxInr,
        totalInr: totals.totalInr,
        status: input.status ?? 'Posted',
        notes: input.notes,
        payments: [],
        createdAt: now,
        updatedAt: now,
        revisions: [makeRevision(s.activeRole, `Created invoice (${input.status ?? 'Posted'}).`)],
      };
      commit((st) => ({
        invoices: [inv, ...st.invoices],
        activities: [
          makeActivity(st.activeRole, 'Create', 'Invoice', inv.id, inv.refCode, `Created invoice ${inv.refCode} for ₹${inv.totalInr}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: inv };
    },

    postInvoice: (id) => {
      const inv = get().invoices.find((i) => i.id === id);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (inv.status !== 'Draft') return { ok: false, error: 'Only draft invoices can be posted.' };
      commit((st) => ({
        invoices: st.invoices.map((i) =>
          i.id === id ? { ...i, status: 'Posted', updatedAt: new Date().toISOString() } : i
        ),
        activities: [
          makeActivity(st.activeRole, 'Post', 'Invoice', inv.id, inv.refCode, `Posted invoice ${inv.refCode}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    voidInvoice: (id, reason) => {
      const inv = get().invoices.find((i) => i.id === id);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      commit((st) => ({
        invoices: st.invoices.map((i) =>
          i.id === id
            ? {
                ...i,
                status: 'Voided',
                notes: `${i.notes ? i.notes + ' | ' : ''}Voided: ${reason}`,
                updatedAt: new Date().toISOString(),
                revisions: [makeRevision(st.activeRole, `Voided invoice: ${reason}`), ...i.revisions],
              }
            : i
        ),
        activities: [
          makeActivity(st.activeRole, 'Void', 'Invoice', inv.id, inv.refCode, `Voided ${inv.refCode}: ${reason}`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    recordPayment: (invoiceId, input) => {
      const s = get();
      const inv = s.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (inv.status === 'Voided' || inv.status === 'Reversed') {
        return { ok: false, error: 'Cannot record payment on a voided/reversed invoice.' };
      }
      if (input.amountInr <= 0) return { ok: false, error: 'Payment amount must be greater than zero.' };
      const currentPaid = getInvoicePaid(inv);
      const balance = round2(inv.totalInr - currentPaid);
      if (input.amountInr > balance + 0.01) {
        return { ok: false, error: `Amount exceeds remaining balance of ₹${balance}.` };
      }
      const allPayCodes = s.invoices.flatMap((i) => i.payments.map((p) => p.refCode));
      const payRef = nextRefCode(s.settings.numbering.payment, allPayCodes);
      const now = new Date().toISOString();
      const payment = {
        id: makeId('pay'),
        refCode: payRef,
        date: input.date,
        amountInr: round2(input.amountInr),
        method: input.method,
        referenceNote: input.referenceNote || `DEMO-${payRef}`,
        reversed: false,
        createdAt: now,
      };
      const newPaid = round2(currentPaid + payment.amountInr);
      const nextStatus: Invoice['status'] = newPaid >= inv.totalInr - 0.01 ? 'Paid' : 'Partially Paid';

      commit((st) => ({
        invoices: st.invoices.map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                status: nextStatus,
                payments: [payment, ...i.payments],
                updatedAt: now,
                revisions: [makeRevision(st.activeRole, `Recorded local demo payment ${payRef} of ₹${payment.amountInr}.`), ...i.revisions],
              }
            : i
        ),
        activities: [
          makeActivity(st.activeRole, 'Payment', 'Invoice', inv.id, inv.refCode, `Recorded demo payment ₹${payment.amountInr} (${payRef}) on ${inv.refCode}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    reversePayment: (invoiceId, paymentId, reason) => {
      const inv = get().invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      const now = new Date().toISOString();
      const nextPayments = inv.payments.map((p) =>
        p.id === paymentId ? { ...p, reversed: true, reversalReason: reason } : p
      );
      const newPaid = round2(nextPayments.filter((p) => !p.reversed).reduce((sum, p) => sum + p.amountInr, 0));
      const nextStatus: Invoice['status'] =
        newPaid <= 0 ? 'Posted' : newPaid >= inv.totalInr - 0.01 ? 'Paid' : 'Partially Paid';

      commit((st) => ({
        invoices: st.invoices.map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                status: nextStatus,
                payments: nextPayments,
                updatedAt: now,
                revisions: [makeRevision(st.activeRole, `Reversed payment: ${reason}`), ...i.revisions],
              }
            : i
        ),
        activities: [
          makeActivity(st.activeRole, 'Reverse', 'Invoice', inv.id, inv.refCode, `Reversed payment on ${inv.refCode}: ${reason}`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true };
    },

    // --- REMINDERS & COMMENTS ---
    addReminder: (input) => {
      const reminder: ReminderLog = {
        ...input,
        id: makeId('rm'),
        status: 'Simulated Sent',
        createdAt: new Date().toISOString(),
      };
      commit((st) => ({
        reminders: [reminder, ...st.reminders],
        activities: [
          makeActivity(st.activeRole, 'Reminder', input.relatedType, input.relatedId, input.relatedRef, `Simulated ${input.channel} reminder logged for ${input.relatedRef}.`),
          ...st.activities.slice(0, 149),
        ],
      }));
      return { ok: true, data: reminder };
    },

    updateReminderStatus: (id, status) => {
      commit((st) => ({
        reminders: st.reminders.map((r) => (r.id === id ? { ...r, status } : r)),
      }));
    },

    addComment: (entityType, entityId, text) => {
      if (!text.trim()) return;
      const role = get().activeRole;
      const comment: CommentNote = {
        id: makeId('cm'),
        entityType,
        entityId,
        authorName: getRoleMeta(role).actorName,
        authorRole: role,
        text: text.trim(),
        createdAt: new Date().toISOString(),
      };
      commit((st) => ({
        comments: [comment, ...st.comments],
      }));
    },
  };
});
