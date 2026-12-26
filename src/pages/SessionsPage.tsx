import React, { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Calendar as CalendarIcon, List, Search, AlertTriangle, CheckCircle2, Eye, Download } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { detectSessionConflicts } from '@/lib/businessRules';
import { exportToCsv } from '@/lib/exportUtils';
import { cn, formatDateSafe, getPackageRemaining, todayIso } from '@/lib/utils';
import { EmptyState, Modal, PageHeader, StatusBadge } from '@/components/ui/Primitives';

export function SessionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pushToast = useToastStore((s) => s.push);
  const {
    activeRole,
    sessions,
    clients,
    therapists,
    services,
    packages,
    settings,
    addSession,
    completeSession,
  } = useAppStore();

  const [view, setView] = useState<'timeline' | 'table'>('timeline');
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState(searchParams.get('stage') || 'ALL');
  const [therapistFilter, setTherapistFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    clientId: clients.find((c) => c.status === 'Active')?.id ?? '',
    therapistId: therapists.find((t) => t.status === 'Active')?.id ?? '',
    serviceId: services.find((s) => s.status === 'Active')?.id ?? '',
    packageId: '',
    date: todayIso(),
    startTime: '10:30',
    durationMinutes: 45,
    visitCount: 1,
    roomLabel: settings.dictionaries.rooms[0] ?? 'Room A — Speech',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1' && can(activeRole, 'edit_sessions')) {
      const presetClient = searchParams.get('clientId');
      if (presetClient) setForm((f) => ({ ...f, clientId: presetClient }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, activeRole, setSearchParams]);

  const activeClientPackages = useMemo(
    () => packages.filter((p) => p.clientId === form.clientId && p.status === 'Active' && getPackageRemaining(p) > 0),
    [packages, form.clientId]
  );

  // Real-time conflict preview inside modal
  const liveConflicts = useMemo(() => {
    if (!modalOpen || !form.clientId || !form.therapistId) return [];
    return detectSessionConflicts(form, sessions, therapists, {
      enableConflictCheck: settings.enableConflictCheck,
      enableCapacityCheck: settings.enableCapacityCheck,
    });
  }, [modalOpen, form, sessions, therapists, settings.enableConflictCheck, settings.enableCapacityCheck]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions
      .filter((s) => {
        if (s.archived) return false;
        if (stageFilter !== 'ALL' && s.stage !== stageFilter) return false;
        if (therapistFilter !== 'ALL' && s.therapistId !== therapistFilter) return false;
        if (dateFilter && s.date !== dateFilter) return false;
        if (q) {
          const cl = clients.find((c) => c.id === s.clientId);
          const th = therapists.find((t) => t.id === s.therapistId);
          return (
            s.refCode.toLowerCase().includes(q) ||
            (cl?.clientAlias.toLowerCase().includes(q) ?? false) ||
            (th?.name.toLowerCase().includes(q) ?? false) ||
            s.serviceNameSnapshot.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
  }, [sessions, clients, therapists, query, stageFilter, therapistFilter, dateFilter]);

  // Group by date for timeline view
  const groupedByDate = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const s of filtered) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const handleServiceChange = (serviceId: string) => {
    const sv = services.find((x) => x.id === serviceId);
    setForm((f) => ({
      ...f,
      serviceId,
      durationMinutes: sv ? sv.durationMinutes : f.durationMinutes,
    }));
  };

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addSession(form, true);
    if (!res.ok) return pushToast('error', 'Scheduling conflict', res.error);
    pushToast('success', 'Session booked', `${res.data?.refCode} on ${form.date} at ${form.startTime}`);
    setModalOpen(false);
  };

  const handleComplete = (id: string, refCode: string) => {
    const res = completeSession(id, 'Present');
    if (!res.ok) return pushToast('error', 'Could not complete', res.error);
    pushToast('success', `${refCode} completed`, 'Attendance documented & linked package redeemed.');
  };

  const handleExport = () => {
    exportToCsv(
      'LEO_TherapyDesk_Sessions_DEMO.csv',
      filtered.map((s) => ({
        RefCode: s.refCode,
        ClientAlias: clients.find((c) => c.id === s.clientId)?.clientAlias ?? '',
        Therapist: therapists.find((t) => t.id === s.therapistId)?.name ?? '',
        Service: s.serviceNameSnapshot,
        Date: s.date,
        StartTime: s.startTime,
        DurationMin: s.durationMinutes,
        Stage: s.stage,
        Attendance: s.attendance,
        Room: s.roomLabel,
        PackageRedeemed: s.packageRedeemed ? 'Yes' : 'No',
      }))
    );
  };

  return (
    <div>
      <PageHeader
        title="Session Calendar & Attendance"
        subtitle="Real-time conflict detection, rescheduling and atomic package credit redemption on completion."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-lilac-200 bg-white dark:bg-surface-darkCard dark:border-slateBlue-700 p-0.5">
              <button
                type="button"
                onClick={() => setView('timeline')}
                className={cn('rounded-md px-2.5 py-1 text-xs font-medium flex items-center gap-1', view === 'timeline' ? 'bg-lilac-600 text-white' : 'text-slateBlue-600 dark:text-slateBlue-300')}
              >
                <CalendarIcon className="h-3.5 w-3.5" /> Timeline
              </button>
              <button
                type="button"
                onClick={() => setView('table')}
                className={cn('rounded-md px-2.5 py-1 text-xs font-medium flex items-center gap-1', view === 'table' ? 'bg-lilac-600 text-white' : 'text-slateBlue-600 dark:text-slateBlue-300')}
              >
                <List className="h-3.5 w-3.5" /> Table
              </button>
            </div>
            {can(activeRole, 'export_data') && (
              <button type="button" className="btn-secondary text-xs py-2" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            )}
            {can(activeRole, 'edit_sessions') && (
              <button type="button" className="btn-primary text-xs py-2" onClick={() => setModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Book Session
              </button>
            )}
          </>
        }
      />

      {/* Filters */}
      <div className="card p-3.5 mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slateBlue-400" />
          <input
            type="text"
            className="input pl-9 py-1.5"
            placeholder="Search ref, client alias, therapist, service..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <input type="date" className="input w-auto py-1.5 text-xs" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
        {dateFilter && (
          <button type="button" className="btn-ghost text-xs py-1.5 px-2" onClick={() => setDateFilter('')}>Clear date</button>
        )}
        <select className="input w-auto py-1.5 text-xs" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
          <option value="ALL">All Stages</option>
          <option value="Scheduled">Scheduled</option>
          <option value="Confirmed">Confirmed</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Rescheduled">Rescheduled</option>
          <option value="Cancelled">Cancelled</option>
          <option value="No-Show">No-Show</option>
        </select>
        <select className="input w-auto py-1.5 text-xs" value={therapistFilter} onChange={(e) => setTherapistFilter(e.target.value)}>
          <option value="ALL">All Therapists</option>
          {therapists.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-6">
          <EmptyState
            icon={CalendarIcon}
            title="No sessions match current filters"
            description="Adjust filters or book a new session slot with conflict checking."
          />
        </div>
      ) : view === 'timeline' ? (
        <div className="space-y-4">
          {groupedByDate.map(([date, list]) => {
            const isToday = date === todayIso();
            return (
              <div key={date} className="card p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white flex items-center gap-2">
                    {formatDateSafe(date, settings.dateFormat)}
                    {isToday && <span className="badge bg-lilac-600 text-white text-[10px]">Today</span>}
                  </h3>
                  <span className="text-xs text-slateBlue-500">{list.length} session(s)</span>
                </div>
                <div className="space-y-2">
                  {list.map((s) => {
                    const cl = clients.find((c) => c.id === s.clientId);
                    const th = therapists.find((t) => t.id === s.therapistId);
                    return (
                      <div key={s.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-lilac-100 dark:border-slateBlue-800 bg-surface-subtle/50 dark:bg-surface-darkSubtle/40 p-3">
                        <div className="flex items-start gap-3">
                          <div className="rounded-lg bg-slateBlue-100 dark:bg-slateBlue-800 px-2.5 py-1 text-center min-w-[66px]">
                            <div className="font-mono text-xs font-bold text-slateBlue-900 dark:text-white">{s.startTime}</div>
                            <div className="text-[10px] text-slateBlue-500 dark:text-slateBlue-300">{s.durationMinutes}m</div>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <Link to={`/sessions/${s.id}`} className="text-sm font-semibold hover:text-lilac-700">{cl?.clientAlias ?? '—'}</Link>
                              <span className="font-mono text-[11px] text-slateBlue-400">{s.refCode}</span>
                              <StatusBadge status={s.stage} />
                              {s.packageRedeemed && <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 text-[10px]">Credit Redeemed</span>}
                            </div>
                            <div className="mt-0.5 text-xs text-slateBlue-500">
                              {s.serviceNameSnapshot} · {th?.name} · {s.roomLabel} · Visit #{s.visitCount}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Link to={`/sessions/${s.id}`} className="btn-secondary text-xs px-2.5 py-1.5">
                            <Eye className="h-3.5 w-3.5" /> Open
                          </Link>
                          {['Scheduled', 'Confirmed', 'In Progress', 'Rescheduled'].includes(s.stage) && can(activeRole, 'complete_sessions') && (
                            <button type="button" className="btn-primary text-xs px-2.5 py-1.5" onClick={() => handleComplete(s.id, s.refCode)}>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Ref</th>
                  <th className="table-th">Client Alias</th>
                  <th className="table-th">Therapist</th>
                  <th className="table-th">Service</th>
                  <th className="table-th">Date / Time</th>
                  <th className="table-th">Visit #</th>
                  <th className="table-th">Attendance</th>
                  <th className="table-th">Stage</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {filtered.map((s) => {
                  const cl = clients.find((c) => c.id === s.clientId);
                  const th = therapists.find((t) => t.id === s.therapistId);
                  return (
                    <tr key={s.id} className="hover:bg-lilac-50/40 dark:hover:bg-surface-darkSubtle/40">
                      <td className="table-td font-mono text-xs text-slateBlue-500">{s.refCode}</td>
                      <td className="table-td text-xs font-semibold">{cl?.clientAlias ?? '—'}</td>
                      <td className="table-td text-xs">{th?.name ?? '—'}</td>
                      <td className="table-td text-xs">{s.serviceNameSnapshot}</td>
                      <td className="table-td text-xs font-mono">{formatDateSafe(s.date, settings.dateFormat)} · {s.startTime}</td>
                      <td className="table-td text-xs font-mono">{s.visitCount}</td>
                      <td className="table-td"><StatusBadge status={s.attendance} /></td>
                      <td className="table-td"><StatusBadge status={s.stage} /></td>
                      <td className="table-td text-right">
                        <Link to={`/sessions/${s.id}`} className="btn-ghost p-1.5"><Eye className="h-3.5 w-3.5" /></Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Book Session Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Book Therapy Session Slot"
        subtitle="Automatic overlap conflict check and therapist capacity verification."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button
              type="submit"
              form="session-form"
              className="btn-primary"
              disabled={liveConflicts.some((c) => c.severity === 'error')}
            >
              Confirm Booking
            </button>
          </>
        }
      >
        <form id="session-form" onSubmit={handleBook} className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="label">Client Alias *</label>
            <select
              className="input"
              value={form.clientId}
              onChange={(e) => setForm({ ...form, clientId: e.target.value, packageId: '' })}
            >
              {clients.filter((c) => c.status !== 'Archived').map((c) => (
                <option key={c.id} value={c.id}>{c.clientAlias} ({c.consentStatus})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Therapist *</label>
            <select className="input" value={form.therapistId} onChange={(e) => setForm({ ...form, therapistId: e.target.value })}>
              {therapists.filter((t) => t.status === 'Active').map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({t.specialtyLabel})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Service *</label>
            <select className="input" value={form.serviceId} onChange={(e) => handleServiceChange(e.target.value)}>
              {services.filter((sv) => sv.status === 'Active').map((sv) => (
                <option key={sv.id} value={sv.id}>{sv.name} · ₹{sv.priceInr}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Link Prepaid Package (Optional)</label>
            <select className="input" value={form.packageId} onChange={(e) => setForm({ ...form, packageId: e.target.value })}>
              <option value="">— No package linked —</option>
              {activeClientPackages.map((p) => (
                <option key={p.id} value={p.id}>{p.refCode} · {p.packageName} ({getPackageRemaining(p)} left)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Date *</label>
            <input type="date" className="input" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div>
            <label className="label">Start Time *</label>
            <input type="time" className="input" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          </div>
          <div>
            <label className="label">Duration (min)</label>
            <input type="number" min={15} max={180} className="input" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Visit Count #</label>
            <input type="number" min={0} className="input" value={form.visitCount} onChange={(e) => setForm({ ...form, visitCount: Number(e.target.value) })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Room / Desk</label>
            <select className="input" value={form.roomLabel} onChange={(e) => setForm({ ...form, roomLabel: e.target.value })}>
              {settings.dictionaries.rooms.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          {liveConflicts.length > 0 && (
            <div className="sm:col-span-2 space-y-1.5">
              {liveConflicts.map((c, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs',
                    c.severity === 'error'
                      ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                      : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                  )}
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{c.message}</span>
                </div>
              ))}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
