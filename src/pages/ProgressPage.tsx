import React, { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, TrendingUp, Eye, Download } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { exportToCsv } from '@/lib/exportUtils';
import { formatDateSafe, todayIso } from '@/lib/utils';
import { DemoBanner, EmptyState, Modal, PageHeader, StatusBadge } from '@/components/ui/Primitives';

export function ProgressPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pushToast = useToastStore((s) => s.push);
  const { activeRole, progressRecords, sessions, clients, therapists, settings, addProgress } = useAppStore();

  const [query, setQuery] = useState('');
  const [goalFilter, setGoalFilter] = useState('ALL');
  const [clientFilter, setClientFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    sessionId: sessions[0]?.id ?? '',
    goalLabel: settings.dictionaries.goalLabels[0] ?? 'Expressive Vocabulary Log',
    observationNote: '',
    recordedMeasure: '',
    unit: settings.dictionaries.units[0] ?? 'Trials (%)',
    nextReviewDate: todayIso(),
    reviewerId: therapists[0]?.id ?? '',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1' && can(activeRole, 'edit_progress')) {
      const presetSession = searchParams.get('sessionId');
      if (presetSession) setForm((f) => ({ ...f, sessionId: presetSession }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, activeRole, setSearchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return progressRecords
      .filter((p) => {
        if (p.archived) return false;
        if (goalFilter !== 'ALL' && p.goalLabel !== goalFilter) return false;
        if (clientFilter !== 'ALL' && p.clientId !== clientFilter) return false;
        if (q) {
          const cl = clients.find((c) => c.id === p.clientId);
          return (
            p.refCode.toLowerCase().includes(q) ||
            p.goalLabel.toLowerCase().includes(q) ||
            p.observationNote.toLowerCase().includes(q) ||
            (cl?.clientAlias.toLowerCase().includes(q) ?? false)
          );
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [progressRecords, clients, query, goalFilter, clientFilter]);

  const chartData = useMemo(() => {
    return filtered
      .map((p) => {
        const val = parseFloat(p.recordedMeasure);
        if (Number.isNaN(val)) return null;
        return {
          ref: p.refCode,
          date: formatDateSafe(p.createdAt, 'dd MMM'),
          value: val,
          label: `${p.goalLabel} (${p.unit})`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .reverse();
  }, [filtered]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const session = sessions.find((s) => s.id === form.sessionId);
    if (!session) return pushToast('error', 'Select a valid linked session');
    if (!form.observationNote.trim() || !form.recordedMeasure.trim()) {
      return pushToast('error', 'Observation note and recorded measure are required');
    }
    const res = addProgress({
      sessionId: form.sessionId,
      clientId: session.clientId,
      goalLabel: form.goalLabel,
      observationNote: form.observationNote,
      recordedMeasure: form.recordedMeasure,
      unit: form.unit,
      nextReviewDate: form.nextReviewDate,
      reviewerId: form.reviewerId,
      reviewStatus: 'Recorded',
    });
    if (!res.ok) return pushToast('error', 'Save failed', res.error);
    pushToast('success', 'Progress record saved', res.data?.refCode);
    setModalOpen(false);
    setForm((f) => ({ ...f, observationNote: '', recordedMeasure: '' }));
  };

  const today = todayIso();

  return (
    <div>
      <PageHeader
        title="Progress & Review Records"
        subtitle="Historical clinician-entered metrics and next review dates. No generated therapy plans or guidance."
        actions={
          <>
            {can(activeRole, 'export_data') && (
              <button
                type="button"
                className="btn-secondary text-xs py-2"
                onClick={() =>
                  exportToCsv(
                    'LEO_TherapyDesk_Progress_DEMO.csv',
                    filtered.map((p) => ({
                      RefCode: p.refCode,
                      ClientAlias: clients.find((c) => c.id === p.clientId)?.clientAlias ?? '',
                      SessionRef: sessions.find((s) => s.id === p.sessionId)?.refCode ?? '',
                      GoalLabel: p.goalLabel,
                      Measure: p.recordedMeasure,
                      Unit: p.unit,
                      NextReviewDate: p.nextReviewDate,
                      Status: p.reviewStatus,
                      ObservationNote: p.observationNote,
                    }))
                  )
                }
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            )}
            {can(activeRole, 'edit_progress') && (
              <button type="button" className="btn-primary text-xs py-2" onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Log Progress Entry
              </button>
            )}
          </>
        }
      />

      <DemoBanner text="Displays historical staff-entered numeric/text observations only. Does not generate therapy goals, treatment plans, or clinical guidance." />

      {/* Filters */}
      <div className="card p-3.5 mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slateBlue-400" />
          <input
            type="text"
            className="input pl-9 py-1.5"
            placeholder="Search ref, goal label, observation..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="input w-auto py-1.5 text-xs" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
          <option value="ALL">All Clients</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.clientAlias}</option>)}
        </select>
        <select className="input w-auto py-1.5 text-xs" value={goalFilter} onChange={(e) => setGoalFilter(e.target.value)}>
          <option value="ALL">All Goal Labels</option>
          {settings.dictionaries.goalLabels.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>

      {/* Historical trend chart when numeric values exist */}
      {chartData.length >= 2 && (
        <div className="card p-4 mb-4">
          <div className="mb-2">
            <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white">Recorded Measure History (Raw Values)</h3>
            <p className="text-[11px] text-slateBlue-500">Filter by a single client and goal label for meaningful unit comparison.</p>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DAF2" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#E2DAF2', fontSize: 12 }} />
                <Line type="monotone" dataKey="value" stroke="#7454B5" strokeWidth={2.5} dot={{ r: 4, fill: '#7454B5' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={TrendingUp}
              title="No progress records found"
              description="Log a staff-entered observation linked to a session."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Ref</th>
                  <th className="table-th">Client / Session</th>
                  <th className="table-th">Clinician-Entered Goal Label</th>
                  <th className="table-th">Measure</th>
                  <th className="table-th">Observation Note</th>
                  <th className="table-th">Next Review</th>
                  <th className="table-th">Reviewer</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {filtered.map((p) => {
                  const cl = clients.find((c) => c.id === p.clientId);
                  const ss = sessions.find((s) => s.id === p.sessionId);
                  const rv = therapists.find((t) => t.id === p.reviewerId);
                  const isOverdue = p.nextReviewDate < today && p.reviewStatus !== 'Reviewed';
                  return (
                    <tr key={p.id} className="hover:bg-lilac-50/40 dark:hover:bg-surface-darkSubtle/40">
                      <td className="table-td font-mono text-xs text-slateBlue-500">{p.refCode}</td>
                      <td className="table-td">
                        <div className="text-xs font-semibold">{cl?.clientAlias ?? '—'}</div>
                        <div className="text-[11px] font-mono text-slateBlue-400">{ss?.refCode ?? '—'}</div>
                      </td>
                      <td className="table-td text-xs font-medium">{p.goalLabel}</td>
                      <td className="table-td text-xs font-mono font-semibold text-lilac-700 dark:text-lilac-300">
                        {p.recordedMeasure} <span className="font-normal text-slateBlue-500">{p.unit}</span>
                      </td>
                      <td className="table-td text-xs text-slateBlue-500 max-w-[230px] truncate">{p.observationNote}</td>
                      <td className="table-td text-xs">
                        <span className={isOverdue ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>
                          {formatDateSafe(p.nextReviewDate, settings.dateFormat)}
                        </span>
                      </td>
                      <td className="table-td text-xs">{rv?.name ?? '—'}</td>
                      <td className="table-td"><StatusBadge status={p.reviewStatus} /></td>
                      <td className="table-td text-right">
                        <Link to={`/progress/${p.id}`} className="btn-ghost p-1.5"><Eye className="h-3.5 w-3.5" /></Link>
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
        title="Log Progress Observation Record"
        subtitle="Record-only structured entry linked to a session."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="progress-form" className="btn-primary">Save Record</button>
          </>
        }
      >
        <form id="progress-form" onSubmit={handleSave} className="grid gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Linked Session *</label>
            <select className="input" value={form.sessionId} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
              {sessions.filter((s) => !s.archived).map((s) => {
                const cl = clients.find((c) => c.id === s.clientId);
                return <option key={s.id} value={s.id}>{s.refCode} · {cl?.clientAlias} ({s.date} {s.startTime})</option>;
              })}
            </select>
          </div>
          <div>
            <label className="label">Clinician-Entered Goal Label</label>
            <select className="input" value={form.goalLabel} onChange={(e) => setForm({ ...form, goalLabel: e.target.value })}>
              {settings.dictionaries.goalLabels.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Reviewer</label>
            <select className="input" value={form.reviewerId} onChange={(e) => setForm({ ...form, reviewerId: e.target.value })}>
              {therapists.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Recorded Measure *</label>
            <input type="text" className="input" required placeholder="e.g. 15 or 75" value={form.recordedMeasure} onChange={(e) => setForm({ ...form, recordedMeasure: e.target.value })} />
          </div>
          <div>
            <label className="label">Unit</label>
            <select className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
              {settings.dictionaries.units.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Agreed Next Review Date *</label>
            <input type="date" className="input" required value={form.nextReviewDate} onChange={(e) => setForm({ ...form, nextReviewDate: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Observation Note *</label>
            <textarea className="input min-h-[80px]" required placeholder="Enter factual session observation (synthetic demo data)..." value={form.observationNote} onChange={(e) => setForm({ ...form, observationNote: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
