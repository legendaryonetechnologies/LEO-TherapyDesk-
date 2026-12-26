import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarClock, ClipboardCheck, Plus, ReceiptIndianRupee, TrendingUp } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { calcAssessmentPercentage, formatCurrency, formatDateSafe, getInvoiceBalance, getPackageRemaining } from '@/lib/utils';
import { PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsAndHistory } from '@/components/CommentsAndHistory';

export function ClientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { clients, therapists, sessions, assessments, progressRecords, packages, invoices, settings } = useAppStore();

  const client = clients.find((c) => c.id === id);
  if (!client) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm font-semibold text-slateBlue-800 dark:text-white">Client profile not found.</p>
        <Link to="/clients" className="btn-primary mt-4 text-xs">Back to Client Registry</Link>
      </div>
    );
  }

  const clSessions = sessions.filter((s) => s.clientId === client.id && !s.archived).sort((a, b) => b.date.localeCompare(a.date));
  const clAssessments = assessments.filter((a) => a.clientId === client.id && !a.archived);
  const clProgress = progressRecords.filter((p) => p.clientId === client.id && !p.archived);
  const clPackages = packages.filter((p) => p.clientId === client.id);
  const clInvoices = invoices.filter((i) => i.clientId === client.id);
  const totalCredits = clPackages.filter((p) => p.status === 'Active').reduce((sum, p) => sum + getPackageRemaining(p), 0);
  const totalBalance = clInvoices.reduce((sum, i) => sum + getInvoiceBalance(i), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${client.clientAlias}`}
        badge={
          <>
            <span className="font-mono text-xs text-slateBlue-500 bg-slateBlue-100 dark:bg-slateBlue-800 px-2 py-0.5 rounded">{client.refCode}</span>
            <StatusBadge status={client.consentStatus} />
            <StatusBadge status={client.status} />
          </>
        }
        subtitle={`Guardian Alias: ${client.guardianAlias} · ${client.ageBand} · ${client.branch}`}
        actions={
          <>
            <Link to="/clients" className="btn-secondary text-xs py-2"><ArrowLeft className="h-3.5 w-3.5" /> Back</Link>
            <button type="button" className="btn-primary text-xs py-2" onClick={() => navigate(`/sessions?new=1&clientId=${client.id}`)}>
              <Plus className="h-3.5 w-3.5" /> Book Session
            </button>
          </>
        }
      />

      {/* Profile Summary Cards */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slateBlue-500 mb-3">Profile & Referral Information</h3>
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-[11px] text-slateBlue-400">Contact Label</dt><dd className="font-medium">{client.contactLabel}</dd></div>
            <div><dt className="text-[11px] text-slateBlue-400">Demo Contact</dt><dd className="font-mono text-xs">{client.contactValue || '—'}</dd></div>
            <div className="sm:col-span-2"><dt className="text-[11px] text-slateBlue-400">Referral Note</dt><dd className="text-xs leading-relaxed">{client.referralNote || '—'}</dd></div>
            <div className="sm:col-span-2"><dt className="text-[11px] text-slateBlue-400">Desk Notes</dt><dd className="text-xs text-slateBlue-600 dark:text-slateBlue-300">{client.notes || '—'}</dd></div>
          </dl>
        </div>

        <div className="card p-5 flex flex-col justify-between gap-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slateBlue-500">Account Snapshot</div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-lilac-50 dark:bg-lilac-950/40 p-3">
              <div className="text-[11px] text-lilac-700 dark:text-lilac-300">Active Credits</div>
              <div className="text-xl font-bold text-lilac-900 dark:text-white">{totalCredits}</div>
            </div>
            <div className="rounded-lg bg-slateBlue-50 dark:bg-slateBlue-900/40 p-3">
              <div className="text-[11px] text-slateBlue-600 dark:text-slateBlue-300">Invoice Due</div>
              <div className="text-lg font-bold text-slateBlue-900 dark:text-white">{formatCurrency(totalBalance, settings.currency)}</div>
            </div>
          </div>
          <div className="text-[11px] text-slateBlue-500 flex justify-between">
            <span>{clSessions.length} sessions · {clAssessments.length} assessments</span>
            <span>{clProgress.length} progress entries</span>
          </div>
        </div>
      </div>

      {/* Linked Sessions & Assessments */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2"><CalendarClock className="h-4 w-4 text-lilac-600" /> Linked Sessions ({clSessions.length})</h3>
            <Link to={`/sessions?new=1&clientId=${client.id}`} className="text-xs font-medium text-lilac-700 hover:underline">+ Book</Link>
          </div>
          {clSessions.length === 0 ? (
            <p className="text-xs text-slateBlue-500 py-4">No sessions linked yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {clSessions.map((s) => {
                const th = therapists.find((t) => t.id === s.therapistId);
                return (
                  <Link key={s.id} to={`/sessions/${s.id}`} className="flex items-center justify-between rounded-lg border border-lilac-100 dark:border-slateBlue-800 p-2.5 hover:bg-lilac-50/60 dark:hover:bg-surface-darkSubtle">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">{s.refCode} · {s.serviceNameSnapshot}</div>
                      <div className="text-[11px] text-slateBlue-500">{formatDateSafe(s.date, settings.dateFormat)} {s.startTime} · {th?.name}</div>
                    </div>
                    <StatusBadge status={s.stage} />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2"><ClipboardCheck className="h-4 w-4 text-slateBlue-600" /> Assessments ({clAssessments.length})</h3>
            <Link to={`/assessments?new=1&clientId=${client.id}`} className="text-xs font-medium text-lilac-700 hover:underline">+ Add</Link>
          </div>
          {clAssessments.length === 0 ? (
            <p className="text-xs text-slateBlue-500 py-4">No assessment records yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {clAssessments.map((a) => {
                const pct = calcAssessmentPercentage(a.enteredScore, a.maxScore);
                return (
                  <Link key={a.id} to={`/assessments/${a.id}`} className="flex items-center justify-between rounded-lg border border-lilac-100 dark:border-slateBlue-800 p-2.5 hover:bg-lilac-50/60 dark:hover:bg-surface-darkSubtle">
                    <div>
                      <div className="text-xs font-semibold">{a.refCode} · {a.assessmentLabel}</div>
                      <div className="text-[11px] text-slateBlue-500">
                        {formatDateSafe(a.date, settings.dateFormat)}
                        {pct !== null ? ` · Entered: ${a.enteredScore}/${a.maxScore} (${pct}%)` : ' · Narrative only'}
                      </div>
                    </div>
                    <StatusBadge status={a.reviewStatus} />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Progress + Billing */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2"><TrendingUp className="h-4 w-4 text-emerald-600" /> Progress Observations ({clProgress.length})</h3>
            <Link to="/progress?new=1" className="text-xs font-medium text-lilac-700 hover:underline">+ Log</Link>
          </div>
          {clProgress.length === 0 ? (
            <p className="text-xs text-slateBlue-500 py-4">No progress records yet.</p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {clProgress.map((p) => (
                <Link key={p.id} to={`/progress/${p.id}`} className="block rounded-lg border border-lilac-100 dark:border-slateBlue-800 p-2.5 hover:bg-lilac-50/60 dark:hover:bg-surface-darkSubtle">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{p.goalLabel}</span>
                    <span className="text-xs font-mono font-bold text-lilac-700 dark:text-lilac-300">{p.recordedMeasure} {p.unit}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slateBlue-500 truncate">{p.observationNote}</div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2"><ReceiptIndianRupee className="h-4 w-4 text-amber-600" /> Packages & Invoices</h3>
            <Link to="/billing?new=package" className="text-xs font-medium text-lilac-700 hover:underline">+ Package</Link>
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {clPackages.map((pk) => (
              <div key={pk.id} className="flex items-center justify-between rounded-lg border border-lilac-100 dark:border-slateBlue-800 p-2.5 text-xs">
                <div>
                  <div className="font-semibold">{pk.packageName} ({pk.refCode})</div>
                  <div className="text-[11px] text-slateBlue-500">{pk.usedSessions}/{pk.purchasedSessions} used · {getPackageRemaining(pk)} remaining</div>
                </div>
                <StatusBadge status={pk.status} />
              </div>
            ))}
            {clInvoices.map((inv) => (
              <Link key={inv.id} to={`/billing/${inv.id}`} className="flex items-center justify-between rounded-lg border border-slateBlue-100 dark:border-slateBlue-800 p-2.5 text-xs hover:bg-slateBlue-50/60 dark:hover:bg-surface-darkSubtle">
                <div>
                  <div className="font-semibold">{inv.refCode}</div>
                  <div className="text-[11px] text-slateBlue-500">Total {formatCurrency(inv.totalInr, inv.currency)} · Due {formatCurrency(getInvoiceBalance(inv), inv.currency)}</div>
                </div>
                <StatusBadge status={inv.status} />
              </Link>
            ))}
            {clPackages.length === 0 && clInvoices.length === 0 && (
              <p className="text-xs text-slateBlue-500 py-4">No packages or invoices linked yet.</p>
            )}
          </div>
        </div>
      </div>

      <CommentsAndHistory entityType="Client" entityId={client.id} revisions={client.revisions} />
    </div>
  );
}
