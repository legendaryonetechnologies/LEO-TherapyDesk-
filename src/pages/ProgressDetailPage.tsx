import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Flag } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { formatDateSafe } from '@/lib/utils';
import { PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsAndHistory } from '@/components/CommentsAndHistory';

export function ProgressDetailPage() {
  const { id } = useParams();
  const pushToast = useToastStore((s) => s.push);
  const { activeRole, progressRecords, clients, sessions, therapists, settings, reviewProgress } = useAppStore();

  const rec = progressRecords.find((p) => p.id === id);
  if (!rec) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm font-semibold">Progress record not found.</p>
        <Link to="/progress" className="btn-primary mt-4 text-xs">Back to Progress Records</Link>
      </div>
    );
  }

  const cl = clients.find((c) => c.id === rec.clientId);
  const ss = sessions.find((s) => s.id === rec.sessionId);
  const rv = therapists.find((t) => t.id === rec.reviewerId);

  return (
    <div className="space-y-5">
      <PageHeader
        title={rec.goalLabel}
        badge={
          <>
            <span className="font-mono text-xs bg-slateBlue-100 dark:bg-slateBlue-800 px-2 py-0.5 rounded">{rec.refCode}</span>
            <StatusBadge status={rec.reviewStatus} />
          </>
        }
        subtitle={`Client: ${cl?.clientAlias ?? '—'} · Linked Session: ${ss?.refCode ?? '—'}`}
        actions={<Link to="/progress" className="btn-secondary text-xs py-2"><ArrowLeft className="h-3.5 w-3.5" /> Back</Link>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2 space-y-4">
          <div className="rounded-xl border border-lilac-200 dark:border-slateBlue-800 bg-lilac-50/50 dark:bg-surface-darkSubtle p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase text-slateBlue-500">Recorded Measure</div>
              <div className="text-2xl font-bold font-mono text-lilac-800 dark:text-lilac-200">{rec.recordedMeasure} {rec.unit}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold uppercase text-slateBlue-500">Next Review Date</div>
              <div className="text-sm font-semibold">{formatDateSafe(rec.nextReviewDate, settings.dateFormat)}</div>
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-slateBlue-500 mb-1">Observation Note</div>
            <p className="text-sm leading-relaxed text-slateBlue-800 dark:text-slateBlue-100">{rec.observationNote}</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs pt-3 border-t border-lilac-100 dark:border-slateBlue-800">
            <div>Reviewer: <strong>{rv?.name ?? '—'}</strong></div>
            <div>Linked Session: {ss ? <Link to={`/sessions/${ss.id}`} className="font-semibold text-lilac-700 hover:underline">{ss.refCode}</Link> : '—'}</div>
          </div>
        </div>

        <div className="card p-5 space-y-2.5">
          <h3 className="text-sm font-semibold">Review Actions</h3>
          {can(activeRole, 'review_progress') ? (
            <>
              <button
                type="button"
                className="btn-primary text-xs w-full"
                onClick={() => {
                  reviewProgress(rec.id, 'Reviewed');
                  pushToast('success', 'Marked Reviewed', rec.refCode);
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Reviewed
              </button>
              <button
                type="button"
                className="btn-secondary text-xs w-full"
                onClick={() => {
                  reviewProgress(rec.id, 'Flagged for Discussion');
                  pushToast('warning', 'Flagged for Discussion', rec.refCode);
                }}
              >
                <Flag className="h-3.5 w-3.5" /> Flag for Discussion
              </button>
            </>
          ) : (
            <p className="text-xs text-slateBlue-500">Your current demo role has read-only review access.</p>
          )}
        </div>
      </div>

      <CommentsAndHistory entityType="Progress" entityId={rec.id} revisions={rec.revisions} />
    </div>
  );
}
