import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileText, XCircle, RotateCcw } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { calcAssessmentPercentage, formatDateSafe } from '@/lib/utils';
import { DemoBanner, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsAndHistory } from '@/components/CommentsAndHistory';

export function AssessmentDetailPage() {
  const { id } = useParams();
  const pushToast = useToastStore((s) => s.push);
  const { activeRole, assessments, clients, therapists, sessions, settings, reviewAssessment } = useAppStore();

  const [reviewNote, setReviewNote] = useState('');

  const rec = assessments.find((a) => a.id === id);
  if (!rec) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm font-semibold">Assessment record not found.</p>
        <Link to="/assessments" className="btn-primary mt-4 text-xs">Back to Assessments</Link>
      </div>
    );
  }

  const client = clients.find((c) => c.id === rec.clientId);
  const therapist = therapists.find((t) => t.id === rec.therapistId);
  const session = rec.sessionId ? sessions.find((s) => s.id === rec.sessionId) : undefined;
  const pct = calcAssessmentPercentage(rec.enteredScore, rec.maxScore);
  const canApprove = can(activeRole, 'approve_assessments');

  const handleReview = (status: 'Approved' | 'Rejected' | 'Revision Needed') => {
    const res = reviewAssessment(rec.id, status, reviewNote || `Marked ${status} in administrative review.`);
    if (!res.ok) return pushToast('error', 'Review failed', res.error);
    pushToast('success', `Status updated to ${status}`, rec.refCode);
    setReviewNote('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${rec.assessmentLabel}`}
        badge={
          <>
            <span className="font-mono text-xs bg-slateBlue-100 dark:bg-slateBlue-800 px-2 py-0.5 rounded">{rec.refCode}</span>
            <StatusBadge status={rec.reviewStatus} />
          </>
        }
        subtitle={`Entered ${formatDateSafe(rec.date, settings.dateFormat)} · Clinician: ${therapist?.name ?? '—'}`}
        actions={<Link to="/assessments" className="btn-secondary text-xs py-2"><ArrowLeft className="h-3.5 w-3.5" /> Back</Link>}
      />

      <DemoBanner text="This record contains synthetic administrative data only. Raw score percentage carries no diagnostic classification or automated recommendation." />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-[11px] text-slateBlue-400">Client Alias</div>
              <Link to={`/clients/${rec.clientId}`} className="font-semibold text-lilac-700 hover:underline">{client?.clientAlias ?? '—'}</Link>
            </div>
            <div>
              <div className="text-[11px] text-slateBlue-400">Linked Session</div>
              {session ? (
                <Link to={`/sessions/${session.id}`} className="font-semibold text-lilac-700 hover:underline">
                  {session.refCode} ({formatDateSafe(session.date, settings.dateFormat)})
                </Link>
              ) : (
                <span className="text-slateBlue-500 text-xs">Not linked</span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-lilac-200 dark:border-slateBlue-800 bg-lilac-50/50 dark:bg-surface-darkSubtle p-4 flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-[11px] uppercase font-semibold text-slateBlue-500">Entered Score / Maximum</div>
              <div className="text-2xl font-bold font-mono text-slateBlue-900 dark:text-white mt-0.5">
                {pct !== null ? `${rec.enteredScore} / ${rec.maxScore}` : 'Narrative Only'}
              </div>
            </div>
            {pct !== null && (
              <div className="text-right">
                <div className="text-[11px] uppercase font-semibold text-slateBlue-500">Arithmetic %</div>
                <div className="text-2xl font-bold text-lilac-700 dark:text-lilac-300">{pct}%</div>
              </div>
            )}
          </div>

          <div>
            <div className="text-[11px] uppercase font-semibold text-slateBlue-500 mb-1">Observation Note</div>
            <p className="text-sm text-slateBlue-800 dark:text-slateBlue-100 leading-relaxed whitespace-pre-wrap">{rec.observation || '—'}</p>
          </div>

          <div className="border-t border-lilac-100 dark:border-slateBlue-800 pt-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slateBlue-700 dark:text-slateBlue-200">
              <FileText className="h-4 w-4 text-slateBlue-500" />
              Document Reference: <span className="font-normal text-slateBlue-500">{rec.documentNote || 'None'}</span>
            </div>
            {rec.documentPreviewDataUrl && rec.documentPreviewDataUrl.startsWith('data:image/') && (
              <img src={rec.documentPreviewDataUrl} alt={rec.documentPreviewName ?? 'Preview'} className="mt-3 max-h-64 rounded-lg border" />
            )}
          </div>
        </div>

        {/* Review Action Panel */}
        <div className="card p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white">Administrative Review</h3>
          {rec.reviewNote && (
            <div className="rounded-lg bg-surface-subtle dark:bg-surface-darkSubtle p-3 text-xs">
              <div className="font-semibold text-slateBlue-700 dark:text-slateBlue-200">Latest Review Note</div>
              <p className="mt-1 text-slateBlue-600 dark:text-slateBlue-300">{rec.reviewNote}</p>
            </div>
          )}
          {canApprove ? (
            <>
              <div>
                <label className="label">Review Note</label>
                <textarea
                  className="input min-h-[75px]"
                  placeholder="Enter administrative review comment..."
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <button type="button" className="btn-primary text-xs w-full" onClick={() => handleReview('Approved')}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve Record
                </button>
                <button type="button" className="btn-secondary text-xs w-full" onClick={() => handleReview('Revision Needed')}>
                  <RotateCcw className="h-3.5 w-3.5" /> Request Revision
                </button>
                <button type="button" className="btn-danger text-xs w-full" onClick={() => handleReview('Rejected')}>
                  <XCircle className="h-3.5 w-3.5" /> Reject Entry
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-slateBlue-500">
              Your current demo role ({activeRole}) has read-only review access. Switch to Practice Owner or Coordinator to approve/reject.
            </p>
          )}
        </div>
      </div>

      <CommentsAndHistory entityType="Assessment" entityId={rec.id} revisions={rec.revisions} />
    </div>
  );
}
