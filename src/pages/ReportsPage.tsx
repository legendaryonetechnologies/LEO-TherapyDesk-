import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { exportTableToPdf, exportToCsv, exportToExcel } from '@/lib/exportUtils';
import { cn, formatCurrency, getInvoiceBalance, getInvoicePaid, getPackageRemaining } from '@/lib/utils';
import { DemoBanner, PageHeader } from '@/components/ui/Primitives';

export function ReportsPage() {
  const { clients, therapists, sessions, assessments, packages, invoices, settings } = useAppStore();

  const [reportTab, setReportTab] = useState<'sessions' | 'workload' | 'financial' | 'assessments'>('sessions');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const allowedClientIds = useMemo(() => {
    const list = branchFilter === 'ALL' ? clients : clients.filter((c) => c.branch === branchFilter);
    return new Set(list.map((c) => c.id));
  }, [clients, branchFilter]);

  const filteredSessions = useMemo(
    () =>
      sessions.filter((s) => {
        if (s.archived || !allowedClientIds.has(s.clientId)) return false;
        if (fromDate && s.date < fromDate) return false;
        if (toDate && s.date > toDate) return false;
        return true;
      }),
    [sessions, allowedClientIds, fromDate, toDate]
  );

  const filteredInvoices = useMemo(
    () =>
      invoices.filter((i) => {
        if (!allowedClientIds.has(i.clientId)) return false;
        if (fromDate && i.issueDate < fromDate) return false;
        if (toDate && i.issueDate > toDate) return false;
        return true;
      }),
    [invoices, allowedClientIds, fromDate, toDate]
  );

  const filteredAssessments = useMemo(
    () =>
      assessments.filter((a) => {
        if (a.archived || !allowedClientIds.has(a.clientId)) return false;
        if (fromDate && a.date < fromDate) return false;
        if (toDate && a.date > toDate) return false;
        return true;
      }),
    [assessments, allowedClientIds, fromDate, toDate]
  );

  const sessionByStage = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of filteredSessions) {
      map.set(s.stage, (map.get(s.stage) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([stage, count]) => ({ stage, count }));
  }, [filteredSessions]);

  const workloadRows = useMemo(() => {
    return therapists
      .filter((t) => t.status !== 'Archived' && (branchFilter === 'ALL' || t.branch === branchFilter))
      .map((t) => {
        const list = filteredSessions.filter((s) => s.therapistId === t.id);
        return {
          Therapist: t.name,
          Specialty: t.specialtyLabel,
          TotalSessions: list.length,
          Completed: list.filter((s) => s.stage === 'Completed').length,
          Booked: list.filter((s) => ['Scheduled', 'Confirmed', 'In Progress', 'Rescheduled'].includes(s.stage)).length,
          CancelledOrNoShow: list.filter((s) => ['Cancelled', 'No-Show'].includes(s.stage)).length,
        };
      });
  }, [therapists, filteredSessions, branchFilter]);

  const financialSummary = useMemo(() => {
    const active = filteredInvoices.filter((i) => !['Voided', 'Reversed'].includes(i.status));
    const invoiced = active.reduce((s, i) => s + i.totalInr, 0);
    const collected = active.reduce((s, i) => s + getInvoicePaid(i), 0);
    const outstanding = active.reduce((s, i) => s + getInvoiceBalance(i), 0);
    const activePackCredits = packages
      .filter((p) => p.status === 'Active' && allowedClientIds.has(p.clientId))
      .reduce((s, p) => s + getPackageRemaining(p), 0);
    return { count: active.length, invoiced, collected, outstanding, activePackCredits };
  }, [filteredInvoices, packages, allowedClientIds]);

  const getExportData = (): { title: string; headers: string[]; rows: (string | number)[][]; objects: Record<string, string | number>[] } => {
    if (reportTab === 'workload') {
      const objects = workloadRows;
      return {
        title: 'Therapist Workload Summary',
        headers: ['Therapist', 'Specialty', 'Total', 'Completed', 'Booked', 'Cancelled/No-Show'],
        rows: workloadRows.map((r) => [r.Therapist, r.Specialty, r.TotalSessions, r.Completed, r.Booked, r.CancelledOrNoShow]),
        objects,
      };
    }
    if (reportTab === 'financial') {
      const objects = filteredInvoices.map((i) => ({
        InvoiceRef: i.refCode,
        ClientAlias: clients.find((c) => c.id === i.clientId)?.clientAlias ?? '',
        IssueDate: i.issueDate,
        Status: i.status,
        TotalINR: i.totalInr,
        PaidINR: getInvoicePaid(i),
        BalanceINR: getInvoiceBalance(i),
      }));
      return {
        title: 'Financial & Package Summary (DEMO)',
        headers: ['Invoice', 'Client', 'Date', 'Status', 'Total', 'Paid', 'Balance'],
        rows: objects.map((o) => [o.InvoiceRef, o.ClientAlias, o.IssueDate, o.Status, o.TotalINR, o.PaidINR, o.BalanceINR]),
        objects,
      };
    }
    if (reportTab === 'assessments') {
      const objects = filteredAssessments.map((a) => ({
        RefCode: a.refCode,
        ClientAlias: clients.find((c) => c.id === a.clientId)?.clientAlias ?? '',
        Date: a.date,
        Label: a.assessmentLabel,
        ReviewStatus: a.reviewStatus,
        Score: a.enteredScore ?? '',
        MaxScore: a.maxScore ?? '',
      }));
      return {
        title: 'Assessment Status Summary',
        headers: ['Ref', 'Client', 'Date', 'Label', 'Status', 'Score', 'Max'],
        rows: objects.map((o) => [o.RefCode, o.ClientAlias, o.Date, o.Label, o.ReviewStatus, o.Score, o.MaxScore]),
        objects,
      };
    }
    const objects = filteredSessions.map((s) => ({
      RefCode: s.refCode,
      Date: s.date,
      Time: s.startTime,
      ClientAlias: clients.find((c) => c.id === s.clientId)?.clientAlias ?? '',
      Therapist: therapists.find((t) => t.id === s.therapistId)?.name ?? '',
      Service: s.serviceNameSnapshot,
      Stage: s.stage,
      Attendance: s.attendance,
    }));
    return {
      title: 'Session Activity Report',
      headers: ['Ref', 'Date', 'Time', 'Client', 'Therapist', 'Service', 'Stage', 'Attendance'],
      rows: objects.map((o) => [o.RefCode, o.Date, o.Time, o.ClientAlias, o.Therapist, o.Service, o.Stage, o.Attendance]),
      objects,
    };
  };

  return (
    <div>
      <PageHeader
        title="Reports & Practice Analytics"
        subtitle="Derived directly from stored records using your active branch and date range filters."
        actions={
          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              className="btn-secondary text-xs py-2"
              onClick={() => {
                const d = getExportData();
                exportToCsv(`LEO_TherapyDesk_${reportTab}_DEMO.csv`, d.objects);
              }}
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              type="button"
              className="btn-secondary text-xs py-2"
              onClick={() => {
                const d = getExportData();
                exportToExcel(`LEO_TherapyDesk_${reportTab}_DEMO.xlsx`, d.title, d.objects);
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </button>
            <button
              type="button"
              className="btn-secondary text-xs py-2"
              onClick={() => {
                const d = getExportData();
                exportTableToPdf(
                  d.title,
                  `Branch: ${branchFilter} | Range: ${fromDate || 'All'} to ${toDate || 'All'}`,
                  d.headers,
                  d.rows,
                  settings,
                  `LEO_TherapyDesk_${reportTab}_DEMO.pdf`
                );
              }}
            >
              <FileText className="h-3.5 w-3.5" /> PDF
            </button>
            <button type="button" className="btn-secondary text-xs py-2" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </div>
        }
      />

      <DemoBanner text="All totals, charts and exports use the exact same filtered synthetic dataset. Financial outputs are DEMO summaries only." />

      {/* Filters */}
      <div className="card p-3.5 mb-4 flex flex-wrap items-center gap-3 no-print">
        <select className="input w-auto py-1.5 text-xs" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
          <option value="ALL">All Demo Branches</option>
          {settings.branches.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slateBlue-500">From</span>
          <input type="date" className="input w-auto py-1.5 text-xs" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <span className="text-slateBlue-500">To</span>
          <input type="date" className="input w-auto py-1.5 text-xs" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          {(fromDate || toDate) && (
            <button type="button" className="btn-ghost text-xs py-1 px-2" onClick={() => { setFromDate(''); setToDate(''); }}>Reset</button>
          )}
        </div>
      </div>

      {/* Report tabs */}
      <div className="mb-4 inline-flex rounded-xl bg-white dark:bg-surface-darkCard p-1 border border-lilac-200/70 dark:border-slateBlue-800 no-print flex-wrap">
        {[
          { id: 'sessions', label: 'Session Activity' },
          { id: 'workload', label: 'Therapist Workload' },
          { id: 'financial', label: 'Billing & Packages' },
          { id: 'assessments', label: 'Assessments Status' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setReportTab(t.id as typeof reportTab)}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors',
              reportTab === t.id ? 'bg-lilac-600 text-white shadow-sm' : 'text-slateBlue-600 hover:bg-lilac-50 dark:text-slateBlue-300'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {reportTab === 'sessions' && (
        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="text-sm font-semibold mb-3">Sessions by Stage ({filteredSessions.length} total)</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sessionByStage}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2DAF2" vertical={false} />
                  <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#7454B5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse">
                <thead><tr><th className="table-th">Ref</th><th className="table-th">Date</th><th className="table-th">Client</th><th className="table-th">Therapist</th><th className="table-th">Service</th><th className="table-th">Stage</th></tr></thead>
                <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                  {filteredSessions.map((s) => (
                    <tr key={s.id}>
                      <td className="table-td font-mono text-xs">{s.refCode}</td>
                      <td className="table-td text-xs">{s.date} {s.startTime}</td>
                      <td className="table-td text-xs">{clients.find((c) => c.id === s.clientId)?.clientAlias}</td>
                      <td className="table-td text-xs">{therapists.find((t) => t.id === s.therapistId)?.name}</td>
                      <td className="table-td text-xs">{s.serviceNameSnapshot}</td>
                      <td className="table-td text-xs font-medium">{s.stage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {reportTab === 'workload' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse">
              <thead><tr><th className="table-th">Therapist</th><th className="table-th">Specialty</th><th className="table-th text-right">Total</th><th className="table-th text-right">Completed</th><th className="table-th text-right">Booked</th><th className="table-th text-right">Cancelled/No-Show</th></tr></thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {workloadRows.map((r) => (
                  <tr key={r.Therapist}>
                    <td className="table-td text-xs font-semibold">{r.Therapist}</td>
                    <td className="table-td text-xs">{r.Specialty}</td>
                    <td className="table-td text-xs font-mono text-right">{r.TotalSessions}</td>
                    <td className="table-td text-xs font-mono text-right text-emerald-700 dark:text-emerald-400">{r.Completed}</td>
                    <td className="table-td text-xs font-mono text-right text-lilac-700 dark:text-lilac-300">{r.Booked}</td>
                    <td className="table-td text-xs font-mono text-right text-rose-600">{r.CancelledOrNoShow}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportTab === 'financial' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="card p-4"><div className="text-xs text-slateBlue-500">Posted Invoices</div><div className="text-2xl font-bold mt-1">{financialSummary.count}</div></div>
            <div className="card p-4"><div className="text-xs text-slateBlue-500">Total Invoiced</div><div className="text-2xl font-bold mt-1">{formatCurrency(financialSummary.invoiced, settings.currency)}</div></div>
            <div className="card p-4"><div className="text-xs text-slateBlue-500">Collected (Demo)</div><div className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{formatCurrency(financialSummary.collected, settings.currency)}</div></div>
            <div className="card p-4"><div className="text-xs text-slateBlue-500">Outstanding Due</div><div className="text-2xl font-bold mt-1 text-amber-700 dark:text-amber-400">{formatCurrency(financialSummary.outstanding, settings.currency)}</div></div>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse">
                <thead><tr><th className="table-th">Invoice</th><th className="table-th">Client</th><th className="table-th">Issue Date</th><th className="table-th">Status</th><th className="table-th text-right">Total</th><th className="table-th text-right">Paid</th><th className="table-th text-right">Balance</th></tr></thead>
                <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                  {filteredInvoices.map((i) => (
                    <tr key={i.id}>
                      <td className="table-td font-mono text-xs">{i.refCode}</td>
                      <td className="table-td text-xs">{clients.find((c) => c.id === i.clientId)?.clientAlias}</td>
                      <td className="table-td text-xs">{i.issueDate}</td>
                      <td className="table-td text-xs">{i.status}</td>
                      <td className="table-td text-xs font-mono text-right">{formatCurrency(i.totalInr, i.currency)}</td>
                      <td className="table-td text-xs font-mono text-right text-emerald-700 dark:text-emerald-400">{formatCurrency(getInvoicePaid(i), i.currency)}</td>
                      <td className="table-td text-xs font-mono text-right">{formatCurrency(getInvoiceBalance(i), i.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {reportTab === 'assessments' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead><tr><th className="table-th">Ref</th><th className="table-th">Client</th><th className="table-th">Date</th><th className="table-th">Assessment Label</th><th className="table-th">Score / Max</th><th className="table-th">Review Status</th></tr></thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {filteredAssessments.map((a) => (
                  <tr key={a.id}>
                    <td className="table-td font-mono text-xs">{a.refCode}</td>
                    <td className="table-td text-xs">{clients.find((c) => c.id === a.clientId)?.clientAlias}</td>
                    <td className="table-td text-xs">{a.date}</td>
                    <td className="table-td text-xs">{a.assessmentLabel}</td>
                    <td className="table-td text-xs font-mono">{a.enteredScore !== null && a.maxScore !== null ? `${a.enteredScore}/${a.maxScore}` : 'Narrative'}</td>
                    <td className="table-td text-xs font-medium">{a.reviewStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
