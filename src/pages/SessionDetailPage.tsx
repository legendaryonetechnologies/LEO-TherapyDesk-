import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CalendarClock, XCircle, ClipboardCheck, TrendingUp } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { formatCurrency, formatDateSafe, getPackageRemaining } from '@/lib/utils';
import { Modal, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsAndHistory } from '@/components/CommentsAndHistory';

export function SessionDetailPage() {
  const { id } = useParams();
  const pushToast = useToastStore((s) => s.push);
  const {
    activeRole,
    sessions,
    clients,
    therapists,
    packages,
    settings,
    completeSession,
    cancelSession,
    rescheduleSession,
  } = useAppStore();

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelType, setCancelType] = useState<'Cancelled' | 'No-Show'>('Cancelled');

  const session = sessions.find((s) => s.id === id);
  const [reschForm, setReschForm] = useState({
    date: session?.date ?? '',
    startTime: session?.startTime ?? '',
    roomLabel: session?.roomLabel ?? '',
    reason: '',
  });

  if (!session) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm font-semibold">Session record not found.</p>
        <Link to="/sessions" className="btn-primary mt-4 text-xs">Back to Session Calendar</Link>
      </div>
    );
  }

  const client = clients.find((c) => c.id === session.clientId);
  const therapist = therapists.find((t) => t.id === session.therapistId);
  const pkg = session.packageId ? packages.find((p) => p.id === session.packageId) : undefined;

  const handleComplete = (attendance: 'Present' | 'Late') => {
    const res = completeSession(session.id, attendance);
    if (!res.ok) return pushToast('error', 'Completion failed', res.error);
    pushToast('success', 'Session completed', pkg ? `Redeemed 1 credit from ${pkg.refCode}.` : 'Attendance recorded.');
  };

  const handleCancel = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cancelSession(session.id, cancelReason || 'Updated by staff demo user.', cancelType);
    if (!res.ok) return pushToast('error', 'Action failed', res.error);
    pushToast('success', `Marked ${cancelType}`, session.packageRedeemed ? 'Previously redeemed credit reversed.' : undefined);
    setCancelOpen(false);
  };

  const handleReschedule = (e: React.FormEvent) => {
    e.preventDefault();
    const res = rescheduleSession(session.id, reschForm.date, reschForm.startTime, reschForm.roomLabel, reschForm.reason || 'Rescheduled by desk.');
    if (!res.ok) return pushToast('error', 'Conflict detected', res.error);
    pushToast('success', 'Session rescheduled', `Moved to ${reschForm.date} ${reschForm.startTime}`);
    setRescheduleOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Session ${session.refCode}`}
        badge={
          <>
            <StatusBadge status={session.stage} />
            <StatusBadge status={session.attendance} />
            {session.packageRedeemed && <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">Credit Redeemed</span>}
          </>
        }
        subtitle={`${formatDateSafe(session.date, settings.dateFormat)} at ${session.startTime} (${session.durationMinutes} min) · ${session.roomLabel}`}
        actions={<Link to="/sessions" className="btn-secondary text-xs py-2"><ArrowLeft className="h-3.5 w-3.5" /> Back</Link>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2 space-y-4">
          <dl className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-[11px] text-slateBlue-400">Client Alias</dt>
              <dd><Link to={`/clients/${session.clientId}`} className="font-semibold text-lilac-700 hover:underline">{client?.clientAlias ?? '—'}</Link></dd>
            </div>
            <div>
              <dt className="text-[11px] text-slateBlue-400">Therapist (Demo)</dt>
              <dd className="font-semibold">{therapist?.name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slateBlue-400">Service Snapshot</dt>
              <dd className="font-medium">{session.serviceNameSnapshot} ({formatCurrency(session.servicePriceSnapshot, settings.currency)})</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slateBlue-400">Visit Count #</dt>
              <dd className="font-mono font-semibold">{session.visitCount}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slateBlue-400">Linked Prepaid Package</dt>
              <dd>
                {pkg ? (
                  <span className="text-xs font-medium">{pkg.refCode} · {pkg.packageName} ({getPackageRemaining(pkg)} / {pkg.purchasedSessions} remaining)</span>
                ) : (
                  <span className="text-xs text-slateBlue-500">None linked</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slateBlue-400">Cancellation / Reschedule Note</dt>
              <dd className="text-xs text-slateBlue-600 dark:text-slateBlue-300">{session.cancellationNote || '—'}</dd>
            </div>
          </dl>

          <div className="pt-4 border-t border-lilac-100 dark:border-slateBlue-800 flex flex-wrap gap-2">
            <Link to={`/assessments?new=1&clientId=${session.clientId}`} className="btn-secondary text-xs py-1.5">
              <ClipboardCheck className="h-3.5 w-3.5" /> Record Assessment
            </Link>
            <Link to={`/progress?new=1&sessionId=${session.id}`} className="btn-secondary text-xs py-1.5">
              <TrendingUp className="h-3.5 w-3.5" /> Log Progress Observation
            </Link>
          </div>
        </div>

        {/* Actions */}
        <div className="card p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white mb-2">Attendance & Workflow</h3>
          {can(activeRole, 'complete_sessions') && session.stage !== 'Completed' && session.stage !== 'Cancelled' && (
            <>
              <button type="button" className="btn-primary text-xs w-full" onClick={() => handleComplete('Present')}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete (Present)
              </button>
              <button type="button" className="btn-secondary text-xs w-full" onClick={() => handleComplete('Late')}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete (Late)
              </button>
            </>
          )}
          {can(activeRole, 'edit_sessions') && session.stage !== 'Completed' && (
            <button
              type="button"
              className="btn-secondary text-xs w-full"
              onClick={() => {
                setReschForm({ date: session.date, startTime: session.startTime, roomLabel: session.roomLabel, reason: '' });
                setRescheduleOpen(true);
              }}
            >
              <CalendarClock className="h-3.5 w-3.5" /> Reschedule Slot
            </button>
          )}
          {can(activeRole, 'edit_sessions') && session.stage !== 'Cancelled' && (
            <button type="button" className="btn-danger text-xs w-full" onClick={() => setCancelOpen(true)}>
              <XCircle className="h-3.5 w-3.5" /> {session.packageRedeemed ? 'Cancel & Reverse Credit' : 'Cancel / No-Show'}
            </button>
          )}
          {pkg && (
            <p className="text-[11px] text-slateBlue-500 pt-2">
              Completing atomically redeems 1 credit from <strong>{pkg.refCode}</strong>. Cancelling reverses it.
            </p>
          )}
        </div>
      </div>

      <CommentsAndHistory entityType="Session" entityId={session.id} revisions={session.revisions} />

      {/* Reschedule Modal */}
      <Modal
        open={rescheduleOpen}
        onClose={() => setRescheduleOpen(false)}
        title="Reschedule Session"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setRescheduleOpen(false)}>Cancel</button>
            <button type="submit" form="resch-form" className="btn-primary">Save New Slot</button>
          </>
        }
      >
        <form id="resch-form" onSubmit={handleReschedule} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">New Date</label><input type="date" className="input" required value={reschForm.date} onChange={(e) => setReschForm({ ...reschForm, date: e.target.value })} /></div>
            <div><label className="label">New Start Time</label><input type="time" className="input" required value={reschForm.startTime} onChange={(e) => setReschForm({ ...reschForm, startTime: e.target.value })} /></div>
          </div>
          <div>
            <label className="label">Room</label>
            <select className="input" value={reschForm.roomLabel} onChange={(e) => setReschForm({ ...reschForm, roomLabel: e.target.value })}>
              {settings.dictionaries.rooms.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div><label className="label">Reason</label><input type="text" className="input" value={reschForm.reason} onChange={(e) => setReschForm({ ...reschForm, reason: e.target.value })} /></div>
        </form>
      </Modal>

      {/* Cancel Modal */}
      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel / Mark No-Show"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCancelOpen(false)}>Back</button>
            <button type="submit" form="cancel-form" className="btn-danger">Confirm</button>
          </>
        }
      >
        <form id="cancel-form" onSubmit={handleCancel} className="space-y-3">
          <div>
            <label className="label">Stage</label>
            <select className="input" value={cancelType} onChange={(e) => setCancelType(e.target.value as 'Cancelled' | 'No-Show')}>
              <option value="Cancelled">Cancelled</option>
              <option value="No-Show">No-Show</option>
            </select>
          </div>
          <div>
            <label className="label">Reason *</label>
            <textarea className="input min-h-[70px]" required value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
