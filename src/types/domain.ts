export type UserRole = 'owner' | 'therapist' | 'coordinator' | 'receptionist' | 'accounts';

export type ConsentStatus = 'Pending' | 'Granted' | 'Under Review' | 'Withdrawn' | 'Expired';
export type ClientStatus = 'Active' | 'On Hold' | 'Inactive' | 'Archived';
export type TherapistStatus = 'Active' | 'On Leave' | 'Archived';
export type ServiceStatus = 'Active' | 'Archived';
export type AssessmentReviewStatus = 'Draft' | 'Submitted' | 'Approved' | 'Rejected' | 'Revision Needed';
export type SessionStage = 'Scheduled' | 'Confirmed' | 'In Progress' | 'Completed' | 'Cancelled' | 'No-Show' | 'Rescheduled';
export type AttendanceStatus = 'Pending' | 'Present' | 'Absent' | 'Late' | 'Excused';
export type ProgressReviewStatus = 'Recorded' | 'Reviewed' | 'Flagged for Discussion' | 'Archived';
export type PackageStatus = 'Draft' | 'Active' | 'Exhausted' | 'Expired' | 'Voided' | 'Archived';
export type InvoiceStatus = 'Draft' | 'Posted' | 'Partially Paid' | 'Paid' | 'Voided' | 'Reversed';
export type PaymentMethod = 'UPI (Demo)' | 'Bank Transfer (Demo)' | 'Card (Demo)' | 'Cash (Demo)' | 'Cheque (Demo)';
export type ReminderChannel = 'Demo SMS' | 'Demo Email' | 'Demo WhatsApp' | 'Desk Note';
export type ReminderStatus = 'Scheduled' | 'Simulated Sent' | 'Dismissed';

export interface RevisionEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  summary: string;
}

export interface Client {
  id: string;
  refCode: string;
  clientAlias: string;
  ageBand: string;
  guardianAlias: string;
  contactLabel: string;
  contactValue: string;
  referralNote: string;
  consentStatus: ConsentStatus;
  branch: string;
  status: ClientStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  revisions: RevisionEntry[];
}

export interface WeeklyAvailabilitySlot {
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  start: string; // HH:mm
  end: string;   // HH:mm
  capacity: number;
}

export interface Therapist {
  id: string;
  refCode: string;
  name: string;
  specialtyLabel: string;
  availabilitySummary: string;
  weeklySlots: WeeklyAvailabilitySlot[];
  branch: string;
  maxDailySessions: number;
  emailAlias: string;
  status: TherapistStatus;
  createdAt: string;
  updatedAt: string;
  revisions: RevisionEntry[];
}

export interface TherapyService {
  id: string;
  refCode: string;
  name: string;
  specialtyLabel: string;
  durationMinutes: number;
  priceInr: number;
  capacity: number;
  description: string;
  status: ServiceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentRecord {
  id: string;
  refCode: string;
  clientId: string;
  therapistId: string;
  sessionId?: string;
  date: string; // YYYY-MM-DD
  assessmentLabel: string;
  enteredScore: number | null;
  maxScore: number | null;
  observation: string;
  documentNote: string;
  documentPreviewName?: string;
  documentPreviewDataUrl?: string;
  reviewStatus: AssessmentReviewStatus;
  reviewerId?: string;
  reviewNote?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  revisions: RevisionEntry[];
}

export interface SessionRecord {
  id: string;
  refCode: string;
  clientId: string;
  therapistId: string;
  serviceId: string;
  packageId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  visitCount: number;
  stage: SessionStage;
  attendance: AttendanceStatus;
  cancellationNote: string;
  roomLabel: string;
  serviceNameSnapshot: string;
  servicePriceSnapshot: number;
  packageRedeemed: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  revisions: RevisionEntry[];
}

export interface ProgressRecord {
  id: string;
  refCode: string;
  sessionId: string;
  clientId: string;
  goalLabel: string;
  observationNote: string;
  recordedMeasure: string;
  unit: string;
  nextReviewDate: string; // YYYY-MM-DD
  reviewerId: string;
  reviewStatus: ProgressReviewStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  revisions: RevisionEntry[];
}

export interface PackageRedemption {
  id: string;
  sessionId: string;
  sessionRef: string;
  date: string;
  delta: number; // +1 redeemed, -1 reversed
  note: string;
  timestamp: string;
}

export interface SessionPackage {
  id: string;
  refCode: string;
  clientId: string;
  serviceId: string;
  packageName: string;
  purchasedSessions: number;
  usedSessions: number;
  feeInr: number;
  discountInr: number;
  currency: string;
  startDate: string;
  expiryDate: string;
  status: PackageStatus;
  redemptionLog: PackageRedemption[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  revisions: RevisionEntry[];
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  qty: number;
  unitPriceInr: number;
  amountInr: number;
}

export interface PaymentEntry {
  id: string;
  refCode: string;
  date: string;
  amountInr: number;
  method: PaymentMethod;
  referenceNote: string;
  reversed: boolean;
  reversalReason?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  refCode: string;
  clientId: string;
  packageId?: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  lineItems: InvoiceLineItem[];
  subtotalInr: number;
  discountInr: number;
  taxPercent: number;
  taxInr: number;
  totalInr: number;
  status: InvoiceStatus;
  notes: string;
  payments: PaymentEntry[];
  createdAt: string;
  updatedAt: string;
  revisions: RevisionEntry[];
}

export interface ReminderLog {
  id: string;
  clientId: string;
  relatedType: 'Package' | 'Review' | 'Invoice' | 'Session';
  relatedId: string;
  relatedRef: string;
  channel: ReminderChannel;
  message: string;
  scheduledDate: string;
  status: ReminderStatus;
  createdAt: string;
}

export interface CommentNote {
  id: string;
  entityType: 'Client' | 'Assessment' | 'Session' | 'Progress' | 'Package' | 'Invoice';
  entityId: string;
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  actorRole: UserRole;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  entityRef: string;
  summary: string;
}

export interface PracticeSettings {
  businessName: string;
  subtitle: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  branches: string[];
  currency: string;
  demoTaxPercent: number;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
  workingHoursStart: string;
  workingHoursEnd: string;
  invoiceFooter: string;
  enableConflictCheck: boolean;
  enableCapacityCheck: boolean;
  requireConsentForSession: boolean;
  reminderLeadDays: number;
  numbering: {
    client: string;
    therapist: string;
    service: string;
    assessment: string;
    session: string;
    progress: string;
    package: string;
    invoice: string;
    payment: string;
  };
  dictionaries: {
    ageBands: string[];
    contactLabels: string[];
    specialtyLabels: string[];
    assessmentLabels: string[];
    goalLabels: string[];
    units: string[];
    rooms: string[];
  };
  notifications: {
    upcomingSessionAlerts: boolean;
    lowPackageBalanceThreshold: number;
    overdueReviewAlerts: boolean;
    pendingAssessmentAlerts: boolean;
  };
}

export interface AppDatabase {
  schemaVersion: number;
  activeRole: UserRole;
  theme: 'light' | 'dark';
  clients: Client[];
  therapists: Therapist[];
  services: TherapyService[];
  assessments: AssessmentRecord[];
  sessions: SessionRecord[];
  progressRecords: ProgressRecord[];
  packages: SessionPackage[];
  invoices: Invoice[];
  reminders: ReminderLog[];
  comments: CommentNote[];
  activities: ActivityLog[];
  settings: PracticeSettings;
}
