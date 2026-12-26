import React, { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, ClipboardCheck, Eye, Download } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { exportToCsv } from '@/lib/exportUtils';
import { calcAssessmentPercentage, formatDateSafe, todayIso } from '@/lib/utils';
import type { AssessmentReviewStatus } from '@/types/domain';
import { DemoBanner, EmptyState, Modal, PageHeader, StatusBadge } from '@/components/ui/Primitives';

export function AssessmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pushToast = useToastStore((s) => s.push);
  const { activeRole, assessments, clients, therapists, sessions, settings, addAssessment } = useAppStore();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    clientId: clients[0]?.id ?? '',
    therapistId: therapists[0]?.id ?? '',
    sessionId: '',
    date: todayIso(),
    assessmentLabel: settings.dictionaries.assessmentLabels[0] ?? 'Speech Intake Checklist (Demo)',
    enteredScore: '',
    maxScore: '',
    observation: '',
    documentNote: '',
    documentPreviewName: '',
    documentPreviewDataUrl: '',
    reviewStatus: 'Submitted' as AssessmentReviewStatus,
  });

  useEffect(() => {
    if (searchParams.get('new') === '1' && can(activeRole, 'edit_assessments')) {
      const presetClient = searchParams.get('clientId');
      setForm((f) => ({ ...f, clientId: presetClient || clients[0]?.id || '' }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, activeRole, clients, setSearchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assessments
      .filter((a) => {
        if (a.archived) return false;
        if (statusFilter !== 'ALL' && a.reviewStatus !== statusFilter) return false;
        if (q) {
          const cl = clients.find((c) => c.id === a.clientId);
          return (
            a.refCode.toLowerCase().includes(q) ||
            a.assessmentLabel.toLowerCase().includes(q) ||
            a.observation.toLowerCase().includes(q) ||
            (cl?.clientAlias.toLowerCase().includes(q) ?? false)
          );
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [assessments, clients, query, statusFilter]);

  const livePct = calcAssessmentPercentage(
    form.enteredScore === '' ? null : Number(form.enteredScore),
    form.maxScore === '' ? null : Number(form.maxScore)
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      pushToast('warning', 'File too large for local preview', 'Keep demo attachments under 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({
        ...f,
        documentPreviewName: file.name,
        documentPreviewDataUrl: typeof reader.result === 'string' ? reader.result : '',
        documentNote: f.documentNote || `Attached local demo file: ${file.name}`,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.clientId || !form.therapistId) {
      return pushToast('error', 'Select client and clinician');
    }
    const score = form.enteredScore === '' ? null : Number(form.enteredScore);
    const maxScore = form.maxScore === '' ? null : Number(form.maxScore);
    if ((score !== null && maxScore === null) || (score === null && maxScore !== null)) {
      return pushToast('error', 'Score & Maximum pair required', 'Enter both values or leave both blank for narrative-only.');
    }

    const res = addAssessment({
      clientId: form.clientId,
      therapistId: form.therapistId,
      sessionId: form.sessionId || undefined,
      date: form.date,
      assessmentLabel: form.assessmentLabel,
      enteredScore: score,
      maxScore,
      observation: form.observation,
      documentNote: form.documentNote,
      documentPreviewName: form.documentPreviewName || undefined,
      documentPreviewDataUrl: form.documentPreviewDataUrl || undefined,
      reviewStatus: form.reviewStatus,
    });
    if (!res.ok) return pushToast('error', 'Validation error', res.error);
    pushToast('success', 'Assessment saved', `${res.data?.refCode} recorded.`);
    setModalOpen(false);
    setForm((f) => ({
      ...f,
      enteredScore: '',
      maxScore: '',
      observation: '',
      documentNote: '',
      documentPreviewName: '',
      documentPreviewDataUrl: '',
    }));
  };

  const handleExport = () => {
    exportToCsv(
      'LEO_TherapyDesk_Assessments_DEMO.csv',
      filtered.map((a) => ({
        RefCode: a.refCode,
        ClientAlias: clients.find((c) => c.id === a.clientId)?.clientAlias ?? '',
        Clinician: therapists.find((t) => t.id === a.therapistId)?.name ?? '',
        Date: a.date,
        AssessmentLabel: a.assessmentLabel,
        EnteredScore: a.enteredScore ?? '',
        MaxScore: a.maxScore ?? '',
        ArithmeticPercent: calcAssessmentPercentage(a.enteredScore, a.maxScore) ?? '',
        ReviewStatus: a.reviewStatus,
        Observation: a.observation,
      }))
    );
  };

  return (
    <div>
      <PageHeader
        title="Assessment Documentation"
        subtitle="Record-only fictional clinician-entered fields. Displays raw arithmetic percentage only when valid."
        actions={
          <>
            {can(activeRole, 'export_data') && (
              <button type="button" className="btn-secondary text-xs py-2" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            )}
            {can(activeRole, 'edit_assessments') && (
              <button type="button" className="btn-primary text-xs py-2" onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> New Assessment Entry
              </button>
            )}
          </>
        }
      />

      <DemoBanner text="No diagnostic interpretation, severity thresholds, or automated clinical conclusions. Entered percentages reflect raw arithmetic (score ÷ maximum) only." />

      <div className="card p-3.5 mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slateBlue-400" />
          <input
            type="text"
            className="input pl-9 py-1.5"
            placeholder="Search ref code, client alias, label..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="input w-auto py-1.5 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Review Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Submitted">Submitted</option>
          <option value="Approved">Approved</option>
          <option value="Revision Needed">Revision Needed</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ClipboardCheck}
              title="No assessment records found"
              description="Create a fictional assessment entry to document clinician-entered scores or notes."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Ref</th>
                  <th className="table-th">Client Alias</th>
                  <th className="table-th">Clinician</th>
                  <th className="table-th">Date</th>
                  <th className="table-th">Assessment Label</th>
                  <th className="table-th">Entered Score / Max</th>
                  <th className="table-th">Observation</th>
                  <th className="table-th">Review Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {filtered.map((a) => {
                  const cl = clients.find((c) => c.id === a.clientId);
                  const th = therapists.find((t) => t.id === a.therapistId);
                  const pct = calcAssessmentPercentage(a.enteredScore, a.maxScore);
                  return (
                    <tr key={a.id} className="hover:bg-lilac-50/40 dark:hover:bg-surface-darkSubtle/40">
                      <td className="table-td font-mono text-xs text-slateBlue-500">{a.refCode}</td>
                      <td className="table-td">
                        <Link to={`/clients/${a.clientId}`} className="font-semibold text-xs hover:text-lilac-700">
                          {cl?.clientAlias ?? '—'}
                        </Link>
                      </td>
                      <td className="table-td text-xs">{th?.name ?? '—'}</td>
                      <td className="table-td text-xs">{formatDateSafe(a.date, settings.dateFormat)}</td>
                      <td className="table-td text-xs font-medium">{a.assessmentLabel}</td>
                      <td className="table-td text-xs font-mono">
                        {pct !== null ? (
                          <div>
                            <span className="font-semibold">{a.enteredScore} / {a.maxScore}</span>
                            <span className="ml-1.5 text-lilac-700 dark:text-lilac-300">({pct}%)</span>
                          </div>
                        ) : (
                          <span className="text-slateBlue-400">Narrative only</span>
                        )}
                      </td>
                      <td className="table-td text-xs text-slateBlue-500 max-w-[230px] truncate">{a.observation || '—'}</td>
                      <td className="table-td"><StatusBadge status={a.reviewStatus} /></td>
                      <td className="table-td text-right">
                        <Link to={`/assessments/${a.id}`} className="btn-ghost p-1.5" title="Inspect & Review">
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Assessment Documentation Entry"
        subtitle="Record-only fictional observation — percentage calculated automatically without interpretation."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="assessment-form" className="btn-primary">Save Record</button>
          </>
        }
      >
        <form id="assessment-form" onSubmit={handleCreate} className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="label">Client Alias *</label>
            <select className="input" value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value, sessionId: '' })}>
              {clients.filter((c) => c.status !== 'Archived').map((c) => (
                <option key={c.id} value={c.id}>{c.clientAlias} ({c.refCode})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Clinician (Demo) *</label>
            <select className="input" value={form.therapistId} onChange={(e) => setForm({ ...form, therapistId: e.target.value })}>
              {therapists.filter((t) => t.status !== 'Archived').map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Assessment Date *</label>
            <input type="date" className="input" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div>
            <label className="label">Assessment Label</label>
            <select className="input" value={form.assessmentLabel} onChange={(e) => setForm({ ...form, assessmentLabel: e.target.value })}>
              {settings.dictionaries.assessmentLabels.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Linked Session (Optional)</label>
            <select className="input" value={form.sessionId} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
              <option value="">— None —</option>
              {sessions.filter((s) => s.clientId === form.clientId).map((s) => (
                <option key={s.id} value={s.id}>{s.refCode} · {s.date} {s.startTime}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Initial Review Status</label>
            <select className="input" value={form.reviewStatus} onChange={(e) => setForm({ ...form, reviewStatus: e.target.value as AssessmentReviewStatus })}>
              <option value="Draft">Draft</option>
              <option value="Submitted">Submitted</option>
            </select>
          </div>
          <div>
            <label className="label">Entered Score (Optional)</label>
            <input type="number" min={0} step="0.5" className="input" placeholder="e.g. 18" value={form.enteredScore} onChange={(e) => setForm({ ...form, enteredScore: e.target.value })} />
          </div>
          <div>
            <label className="label">Maximum Possible Score</label>
            <input type="number" min={1} step="0.5" className="input" placeholder="e.g. 25" value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} />
            {livePct !== null && (
              <p className="mt-1 text-xs font-semibold text-lilac-700 dark:text-lilac-300">
                Arithmetic Percentage: {livePct}% (no diagnostic meaning)
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="label">Observation Note</label>
            <textarea className="input min-h-[80px]" placeholder="Fictional clinician-entered observation..." value={form.observation} onChange={(e) => setForm({ ...form, observation: e.target.value })} />
          </div>
          <div>
            <label className="label">Document Reference Note</label>
            <input type="text" className="input" placeholder="e.g. intake_sheet_demo.pdf" value={form.documentNote} onChange={(e) => setForm({ ...form, documentNote: e.target.value })} />
          </div>
          <div>
            <label className="label">Local Preview File (Optional, &lt;1.5 MB)</label>
            <input type="file" className="input text-xs py-1.5" onChange={handleFileChange} accept="image/*,.pdf,.txt" />
          </div>
        </form>
      </Modal>
    </div>
  );
}
