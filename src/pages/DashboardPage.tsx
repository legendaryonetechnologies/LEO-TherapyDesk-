import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Plus,
  ReceiptIndianRupee,
  AlertTriangle,
  Users,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { formatCurrency, formatDateSafe, formatDateTime, getInvoiceBalance, getPackageRemaining, todayIso } from '@/lib/utils';
import { DemoBanner, PageHeader, StatusBadge } from '@/components/ui/Primitives';

const PIE_COLORS = ['#7454B5', '#5F84B0', '#10B981', '#F59E0B', '#E11D48', '#94A3B8'];

export function DashboardPage() {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const {
    activeRole,
    clients,
    therapists,
    assessments,
    sessions,
    progressRecords,
    packages,
    invoices,
    activities,
    settings,
    completeSession,
  } = useAppStore();

  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const today = todayIso();

  const filteredClients = useMemo(
    () => (branchFilter === 'ALL' ? clients : clients.filter((c) => c.branch === branchFilter)),
    [clients, branchFilter]
  );
  const clientIdSet = useMemo(() => new Set(filteredClients.map((c) => c.id)), [filteredClients]);

  const filteredSessions = useMemo(
    () => sessions.filter((s) => !s.archived && clientIdSet.has(s.clientId)),
    [sessions, clientIdSet]
  );

  const metrics = useMemo(() => {
    const booked = filteredSessions.filter((s) => ['Scheduled', 'Confirmed', 'In Progress', 'Rescheduled'].includes(s.stage)).length;
    const completed = filteredSessions.filter((s) => s.stage === 'Completed').length;
    const totalRemainingCredits = packages
      .filter((p) => p.status === 'Active' && clientIdSet.has(p.clientId))
      .reduce((sum, p) => sum + getPackageRemaining(p), 0);
    const pendingAssessments = assessments.filter(
      (a) => !a.archived && clientIdSet.has(a.clientId) && ['Draft', 'Submitted', 'Revision Needed'].includes(a.reviewStatus)
    ).length;
    const upcomingReviews = progressRecords.filter(
      (p) => !p.archived && clientIdSet.has(p.clientId) && p.nextReviewDate >= today && p.reviewStatus !== 'Reviewed'
    ).length;
    const overdueReviews = progressRecords.filter(
      (p) => !p.archived && clientIdSet.has(p.clientId) && p.nextReviewDate < today && p.reviewStatus !== 'Reviewed'
    ).length;
    const outstandingBalance = invoices
      .filter((i) => clientIdSet.has(i.clientId) && !['Voided', 'Reversed', 'Draft'].includes(i.status))
      .reduce((sum, i) => sum + getInvoiceBalance(i), 0);
    return { booked, completed, totalRemainingCredits, pendingAssessments, upcomingReviews, overdueReviews, outstandingBalance };
  }, [filteredSessions, packages, assessments, progressRecords, invoices, clientIdSet, today]);

  // Today's working session timeline
  const todayQueue = useMemo(
    () =>
      filteredSessions
        .filter((s) => s.date === today)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [filteredSessions, today]
  );

  // Therapist workload chart
  const workloadData = useMemo(() => {
    const relevant = branchFilter === 'ALL' ? therapists : therapists.filter((t) => t.branch === branchFilter);
    return relevant
      .filter((t) => t.status !== 'Archived')
      .map((t) => {
        const tSessions = filteredSessions.filter((s) => s.therapistId === t.id);
        return {
          name: t.name.split(' ')[0],
          fullName: t.name,
          Completed: tSessions.filter((s) => s.stage === 'Completed').length,
          Booked: tSessions.filter((s) => ['Scheduled', 'Confirmed', 'In Progress', 'Rescheduled'].includes(s.stage)).length,
        };
      });
  }, [therapists, filteredSessions, branchFilter]);

  // Stage breakdown pie
  const stageBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of filteredSessions) {
      counts.set(s.stage, (counts.get(s.stage) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [filteredSessions]);

  const lowBalancePacks = useMemo(
    () =>
      packages
        .filter((p) => p.status === 'Active' && clientIdSet.has(p.clientId) && getPackageRemaining(p) <= settings.notifications.lowPackageBalanceThreshold)
        .slice(0, 4),
    [packages, clientIdSet, settings.notifications.lowPackageBalanceThreshold]
  );

  const overdueList = useMemo(
    () =>
      progressRecords
        .filter((p) => !p.archived && clientIdSet.has(p.clientId) && p.nextReviewDate < today && p.reviewStatus !== 'Reviewed')
        .slice(0, 4),
    [progressRecords, clientIdSet, today]
  );

  const handleQuickComplete = (sessionId: string, refCode: string) => {
    const res = completeSession(sessionId, 'Present');
    if (!res.ok) {
      pushToast('error', 'Could not complete session', res.error);
      return;
    }
    pushToast('success', `${refCode} marked Completed`, 'Linked package credit redeemed if applicable.');
  };

  return (
    <div>
      <PageHeader
        title="Practice Operations Dashboard"
        subtitle="Live administrative snapshot of sessions, packages, therapist workload and review dates."
        actions={
          <>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="input w-auto py-1.5 text-xs"
              aria-label="Filter by branch"
            >
              <option value="ALL">All Demo Branches</option>
              {settings.branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            {can(activeRole, 'edit_sessions') && (
              <button type="button" className="btn-primary text-xs py-2" onClick={() => navigate('/sessions?new=1')}>
                <Plus className="h-3.5 w-3.5" />
                Book Session
              </button>
            )}
            {can(activeRole, 'edit_clients') && (
              <button type="button" className="btn-secondary text-xs py-2" onClick={() => navigate('/clients?new=1')}>
                <Users className="h-3.5 w-3.5" />
                New Client
              </button>
            )}
          </>
        }
      />

      <DemoBanner text="Administrative demonstration workspace with fictional synthetic profiles only. No real patient records, medical diagnoses, or automated therapy recommendations." />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 mb-5">
        <button
          type="button"
          onClick={() => navigate('/sessions')}
          className="card p-4 text-left hover:shadow-cardHover hover:border-lilac-300 transition-all"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slateBlue-500">
            <span>Sessions Booked</span>
            <CalendarClock className="h-4 w-4 text-lilac-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slateBlue-900 dark:text-white">{metrics.booked}</div>
          <div className="mt-1 text-[11px] text-slateBlue-500">{todayQueue.length} scheduled today</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/sessions?stage=Completed')}
          className="card p-4 text-left hover:shadow-cardHover hover:border-emerald-300 transition-all"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slateBlue-500">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slateBlue-900 dark:text-white">{metrics.completed}</div>
          <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">Attendance documented</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/billing')}
          className="card p-4 text-left hover:shadow-cardHover hover:border-slateBlue-300 transition-all"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slateBlue-500">
            <span>Package Credits</span>
            <ReceiptIndianRupee className="h-4 w-4 text-slateBlue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slateBlue-900 dark:text-white">{metrics.totalRemainingCredits}</div>
          <div className="mt-1 text-[11px] text-slateBlue-500">{formatCurrency(metrics.outstandingBalance, settings.currency)} due</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/assessments')}
          className="card p-4 text-left hover:shadow-cardHover hover:border-amber-300 transition-all"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slateBlue-500">
            <span>Pending Assessments</span>
            <ClipboardCheck className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slateBlue-900 dark:text-white">{metrics.pendingAssessments}</div>
          <div className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">Draft / awaiting review</div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/progress')}
          className="card p-4 text-left hover:shadow-cardHover hover:border-rose-300 transition-all col-span-2 lg:col-span-1"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slateBlue-500">
            <span>Review Dates</span>
            <TrendingUp className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slateBlue-900 dark:text-white">
            {metrics.upcomingReviews}
            {metrics.overdueReviews > 0 && (
              <span className="ml-2 text-xs font-semibold text-rose-600">({metrics.overdueReviews} overdue)</span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slateBlue-500">Upcoming progress checks</div>
        </button>
      </div>

      {/* Main Working Area: Today's Therapy Session Timeline + Alerts */}
      <div className="grid gap-5 lg:grid-cols-3 mb-5">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slateBlue-900 dark:text-white flex items-center gap-2">
                <Clock className="h-4 w-4 text-lilac-600" />
                Today’s Session Timeline ({formatDateSafe(today, settings.dateFormat)})
              </h2>
              <p className="text-xs text-slateBlue-500">Primary working queue — click a session to inspect or complete attendance.</p>
            </div>
            <Link to="/sessions" className="text-xs font-medium text-lilac-700 hover:underline flex items-center gap-1 dark:text-lilac-300">
              Full Calendar <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {todayQueue.length === 0 ? (
            <div className="rounded-lg border border-dashed border-lilac-200 dark:border-slateBlue-700 p-8 text-center text-xs text-slateBlue-500">
              No sessions scheduled for today under the current branch filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {todayQueue.map((s) => {
                const cl = clients.find((c) => c.id === s.clientId);
                const th = therapists.find((t) => t.id === s.therapistId);
                const pkg = s.packageId ? packages.find((p) => p.id === s.packageId) : undefined;
                return (
                  <div
                    key={s.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-lilac-200/70 dark:border-slateBlue-800 bg-surface-subtle/60 dark:bg-surface-darkSubtle/50 p-3.5 hover:border-lilac-400 transition-colors"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="shrink-0 rounded-lg bg-lilac-100 dark:bg-lilac-950/60 px-2.5 py-1.5 text-center min-w-[68px]">
                        <div className="text-xs font-bold text-lilac-800 dark:text-lilac-200 font-mono">{s.startTime}</div>
                        <div className="text-[10px] text-lilac-600 dark:text-lilac-300">{s.durationMinutes} min</div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link to={`/sessions/${s.id}`} className="text-sm font-semibold text-slateBlue-900 dark:text-white hover:text-lilac-700">
                            {cl?.clientAlias ?? 'Unknown Client'}
                          </Link>
                          <span className="text-[11px] font-mono text-slateBlue-400">{s.refCode}</span>
                          <StatusBadge status={s.stage} />
                        </div>
                        <div className="mt-1 text-xs text-slateBlue-500 flex flex-wrap gap-x-3 gap-y-0.5">
                          <span>{s.serviceNameSnapshot}</span>
                          <span>· Therapist: {th?.name ?? '—'}</span>
                          <span>· {s.roomLabel}</span>
                          {pkg && <span className="text-lilac-700 dark:text-lilac-300">· Pack: {pkg.refCode} ({getPackageRemaining(pkg)} left)</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link to={`/sessions/${s.id}`} className="btn-secondary text-xs px-2.5 py-1.5">
                        Details
                      </Link>
                      {s.stage !== 'Completed' && s.stage !== 'Cancelled' && can(activeRole, 'complete_sessions') && (
                        <button
                          type="button"
                          onClick={() => handleQuickComplete(s.id, s.refCode)}
                          className="btn-primary text-xs px-2.5 py-1.5"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Exceptions & Notices */}
        <div className="card p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slateBlue-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Exceptions & Follow-ups
            </h2>
            <p className="text-xs text-slateBlue-500">Low balances, overdue reviews & quick actions.</p>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slateBlue-400 mb-2">Low Package Balances</div>
            {lowBalancePacks.length === 0 ? (
              <p className="text-xs text-slateBlue-500">All active packages have healthy balances.</p>
            ) : (
              <div className="space-y-2">
                {lowBalancePacks.map((p) => {
                  const cl = clients.find((c) => c.id === p.clientId);
                  return (
                    <Link
                      key={p.id}
                      to="/billing"
                      className="flex items-center justify-between rounded-lg border border-amber-200/80 bg-amber-50/50 px-3 py-2 text-xs hover:bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slateBlue-900 dark:text-white truncate">{cl?.clientAlias}</div>
                        <div className="text-[11px] text-slateBlue-500">{p.refCode} · {p.packageName}</div>
                      </div>
                      <span className="shrink-0 font-bold text-amber-700 dark:text-amber-300">{getPackageRemaining(p)} left</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slateBlue-400 mb-2">Overdue Reviews</div>
            {overdueList.length === 0 ? (
              <p className="text-xs text-slateBlue-500">No overdue review dates.</p>
            ) : (
              <div className="space-y-2">
                {overdueList.map((pr) => {
                  const cl = clients.find((c) => c.id === pr.clientId);
                  return (
                    <Link
                      key={pr.id}
                      to={`/progress/${pr.id}`}
                      className="flex items-center justify-between rounded-lg border border-rose-200/80 bg-rose-50/50 px-3 py-2 text-xs hover:bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slateBlue-900 dark:text-white truncate">{cl?.clientAlias}</div>
                        <div className="text-[11px] text-slateBlue-500">{pr.goalLabel}</div>
                      </div>
                      <span className="shrink-0 font-semibold text-rose-600 dark:text-rose-400">{formatDateSafe(pr.nextReviewDate, settings.dateFormat)}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-lilac-100 dark:border-slateBlue-800 mt-auto">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slateBlue-400 mb-2">Quick Workflow Links</div>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/assessments?new=1" className="btn-secondary text-xs py-1.5">New Assessment</Link>
              <Link to="/progress?new=1" className="btn-secondary text-xs py-1.5">Log Progress</Link>
              <Link to="/billing?new=package" className="btn-secondary text-xs py-1.5">Issue Package</Link>
              <Link to="/reports" className="btn-secondary text-xs py-1.5">View Reports</Link>
            </div>
          </div>
        </div>
      </div>

      {/* Charts + Activity Feed */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white mb-1">Therapist Workload</h3>
          <p className="text-xs text-slateBlue-500 mb-4">Completed vs active booked sessions</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workloadData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DAF2" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#E2DAF2', fontSize: 12 }} />
                <Bar dataKey="Completed" stackId="a" fill="#7454B5" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Booked" stackId="a" fill="#ACC3DC" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white mb-1">Session Stage Mix</h3>
          <p className="text-xs text-slateBlue-500 mb-4">Derived across {filteredSessions.length} active records</p>
          <div className="h-56 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stageBreakdown} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                  {stageBreakdown.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#E2DAF2', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white mb-1">Recent Activity</h3>
          <p className="text-xs text-slateBlue-500 mb-3">Latest persisted demonstration actions</p>
          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {activities.slice(0, 8).map((a) => (
              <div key={a.id} className="flex items-start gap-2.5 text-xs border-b last:border-b-0 border-lilac-100 dark:border-slateBlue-800 pb-2">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-lilac-500" />
                <div className="min-w-0">
                  <div className="text-slateBlue-800 dark:text-slateBlue-100 leading-snug">{a.summary}</div>
                  <div className="mt-0.5 text-[10px] text-slateBlue-400">
                    {a.actorName} · {formatDateTime(a.timestamp)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
