import React, { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, ReceiptIndianRupee, Package, BellRing, Eye, Download, Send } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { exportToCsv } from '@/lib/exportUtils';
import { cn, formatCurrency, formatDateSafe, getInvoiceBalance, getInvoicePaid, getPackageRemaining, todayIso } from '@/lib/utils';
import type { ReminderChannel } from '@/types/domain';
import { DemoBanner, Modal, PageHeader, StatusBadge } from '@/components/ui/Primitives';

export function BillingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pushToast = useToastStore((s) => s.push);
  const {
    activeRole,
    clients,
    services,
    packages,
    invoices,
    reminders,
    settings,
    addPackage,
    addInvoice,
    addReminder,
  } = useAppStore();

  const [tab, setTab] = useState<'packages' | 'invoices' | 'reminders'>('packages');
  const [pkgModal, setPkgModal] = useState(false);
  const [invModal, setInvModal] = useState(false);
  const [remModal, setRemModal] = useState(false);

  const [pkgForm, setPkgForm] = useState({
    clientId: clients[0]?.id ?? '',
    serviceId: services[0]?.id ?? '',
    packageName: 'Speech 8-Session Pack',
    purchasedSessions: 8,
    feeInr: 8800,
    discountInr: 0,
    startDate: todayIso(),
    expiryDate: '',
    notes: '',
    autoCreateInvoice: true,
  });

  const [invForm, setInvForm] = useState({
    clientId: clients[0]?.id ?? '',
    description: 'Individual Session Fee (Demo)',
    qty: 1,
    unitPriceInr: 1200,
    discountInr: 0,
    dueDate: todayIso(),
    notes: '',
  });

  const [remForm, setRemForm] = useState({
    clientId: clients[0]?.id ?? '',
    relatedType: 'Package' as 'Package' | 'Review' | 'Invoice' | 'Session',
    relatedRef: packages[0]?.refCode ?? '',
    channel: 'Demo WhatsApp' as ReminderChannel,
    message: 'DEMO REMINDER: Friendly follow-up regarding your scheduled session package balance.',
    scheduledDate: todayIso(),
  });

  useEffect(() => {
    const newParam = searchParams.get('new');
    if (newParam === 'package' && can(activeRole, 'edit_billing')) {
      setTab('packages');
      setPkgModal(true);
      setSearchParams({}, { replace: true });
    } else if (newParam === 'invoice' && can(activeRole, 'edit_billing')) {
      setTab('invoices');
      setInvModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, activeRole, setSearchParams]);

  const totals = useMemo(() => {
    const remainingCredits = packages.filter((p) => p.status === 'Active').reduce((s, p) => s + getPackageRemaining(p), 0);
    const invoicedTotal = invoices.filter((i) => !['Voided', 'Reversed'].includes(i.status)).reduce((s, i) => s + i.totalInr, 0);
    const collectedTotal = invoices.filter((i) => !['Voided', 'Reversed'].includes(i.status)).reduce((s, i) => s + getInvoicePaid(i), 0);
    const balanceDue = invoices.reduce((s, i) => s + getInvoiceBalance(i), 0);
    return { remainingCredits, invoicedTotal, collectedTotal, balanceDue };
  }, [packages, invoices]);

  const handleCreatePackage = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPackage({
      ...pkgForm,
      expiryDate: pkgForm.expiryDate || pkgForm.startDate,
    });
    if (!res.ok) return pushToast('error', 'Failed to create package', res.error);
    pushToast(
      'success',
      `Issued ${res.data?.pkg.refCode}`,
      res.data?.invoice ? `Linked invoice ${res.data.invoice.refCode} created.` : undefined
    );
    setPkgModal(false);
  };

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addInvoice({
      clientId: invForm.clientId,
      issueDate: todayIso(),
      dueDate: invForm.dueDate,
      lineItems: [
        {
          id: `li_${Date.now()}`,
          description: invForm.description,
          qty: invForm.qty,
          unitPriceInr: invForm.unitPriceInr,
          amountInr: invForm.qty * invForm.unitPriceInr,
        },
      ],
      discountInr: invForm.discountInr,
      taxPercent: settings.demoTaxPercent,
      notes: invForm.notes || 'Standalone demo invoice.',
      status: 'Posted',
    });
    if (!res.ok) return pushToast('error', 'Failed to create invoice', res.error);
    pushToast('success', `Invoice ${res.data?.refCode} posted`);
    setInvModal(false);
  };

  const handleSendReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addReminder({
      clientId: remForm.clientId,
      relatedType: remForm.relatedType,
      relatedId: remForm.relatedRef,
      relatedRef: remForm.relatedRef,
      channel: remForm.channel,
      message: remForm.message,
      scheduledDate: remForm.scheduledDate,
    });
    if (!res.ok) return;
    pushToast('info', 'Reminder simulated (DEMO)', `No real message was sent. Logged under ${remForm.channel}.`);
    setRemModal(false);
  };

  const canEdit = can(activeRole, 'edit_billing');

  return (
    <div>
      <PageHeader
        title="Plans, Packages & Billing"
        subtitle="Prepaid session credit accounting, local payment entries, DEMO receipts and reminder simulation."
        actions={
          <>
            {can(activeRole, 'export_data') && (
              <button
                type="button"
                className="btn-secondary text-xs py-2"
                onClick={() =>
                  exportToCsv(
                    'LEO_TherapyDesk_Invoices_DEMO.csv',
                    invoices.map((i) => ({
                      InvoiceRef: i.refCode,
                      Client: clients.find((c) => c.id === i.clientId)?.clientAlias ?? '',
                      IssueDate: i.issueDate,
                      TotalINR: i.totalInr,
                      PaidINR: getInvoicePaid(i),
                      BalanceINR: getInvoiceBalance(i),
                      Status: i.status,
                    }))
                  )
                }
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
            )}
            {canEdit && (
              <>
                <button type="button" className="btn-secondary text-xs py-2" onClick={() => setInvModal(true)}>
                  <Plus className="h-3.5 w-3.5" /> New Invoice
                </button>
                <button type="button" className="btn-primary text-xs py-2" onClick={() => setPkgModal(true)}>
                  <Plus className="h-3.5 w-3.5" /> Issue Package
                </button>
              </>
            )}
          </>
        }
      />

      <DemoBanner text="DEMO ACCOUNTING ONLY — No real payments, bank transfers, GST filings, or outbound SMS/WhatsApp messages occur. All reminders and payments are simulated locally." />

      {/* Summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <div className="card p-4">
          <div className="text-xs text-slateBlue-500">Active Remaining Credits</div>
          <div className="mt-1 text-2xl font-bold text-lilac-700 dark:text-lilac-300">{totals.remainingCredits}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slateBlue-500">Total Invoiced (Posted)</div>
          <div className="mt-1 text-2xl font-bold text-slateBlue-900 dark:text-white">{formatCurrency(totals.invoicedTotal, settings.currency)}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slateBlue-500">Collected (Local Demo)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(totals.collectedTotal, settings.currency)}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slateBlue-500">Outstanding Balance</div>
          <div className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400">{formatCurrency(totals.balanceDue, settings.currency)}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex items-center justify-between flex-wrap gap-3">
        <div className="inline-flex rounded-xl bg-white dark:bg-surface-darkCard p-1 border border-lilac-200/70 dark:border-slateBlue-800">
          {[
            { id: 'packages', label: `Prepaid Packages (${packages.length})`, icon: Package },
            { id: 'invoices', label: `Invoices & Payments (${invoices.length})`, icon: ReceiptIndianRupee },
            { id: 'reminders', label: `Reminder Simulation (${reminders.length})`, icon: BellRing },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors',
                  tab === item.id
                    ? 'bg-lilac-600 text-white shadow-sm'
                    : 'text-slateBlue-600 hover:bg-lilac-50 dark:text-slateBlue-300 dark:hover:bg-surface-darkSubtle'
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
        </div>
        {tab === 'reminders' && (
          <button type="button" className="btn-primary text-xs py-1.5" onClick={() => setRemModal(true)}>
            <Send className="h-3.5 w-3.5" /> Simulate Reminder
          </button>
        )}
      </div>

      {tab === 'packages' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Ref</th>
                  <th className="table-th">Client Alias</th>
                  <th className="table-th">Package Name</th>
                  <th className="table-th">Purchased</th>
                  <th className="table-th">Used</th>
                  <th className="table-th">Remaining</th>
                  <th className="table-th">Fee</th>
                  <th className="table-th">Expiry</th>
                  <th className="table-th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {packages.map((p) => {
                  const cl = clients.find((c) => c.id === p.clientId);
                  const rem = getPackageRemaining(p);
                  return (
                    <tr key={p.id} className="hover:bg-lilac-50/40 dark:hover:bg-surface-darkSubtle/40">
                      <td className="table-td font-mono text-xs text-slateBlue-500">{p.refCode}</td>
                      <td className="table-td text-xs font-semibold">
                        <Link to={`/clients/${p.clientId}`} className="hover:text-lilac-700">{cl?.clientAlias ?? '—'}</Link>
                      </td>
                      <td className="table-td text-xs font-medium">{p.packageName}</td>
                      <td className="table-td text-xs font-mono">{p.purchasedSessions}</td>
                      <td className="table-td text-xs font-mono">{p.usedSessions}</td>
                      <td className="table-td">
                        <span className={cn('font-mono text-xs font-bold', rem <= 2 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400')}>
                          {rem}
                        </span>
                      </td>
                      <td className="table-td text-xs font-mono">{formatCurrency(p.feeInr - p.discountInr, p.currency)}</td>
                      <td className="table-td text-xs">{formatDateSafe(p.expiryDate, settings.dateFormat)}</td>
                      <td className="table-td"><StatusBadge status={p.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'invoices' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Invoice Ref</th>
                  <th className="table-th">Client Alias</th>
                  <th className="table-th">Issue Date</th>
                  <th className="table-th">Total</th>
                  <th className="table-th">Paid (Demo)</th>
                  <th className="table-th">Balance</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {invoices.map((inv) => {
                  const cl = clients.find((c) => c.id === inv.clientId);
                  return (
                    <tr key={inv.id} className="hover:bg-lilac-50/40 dark:hover:bg-surface-darkSubtle/40">
                      <td className="table-td font-mono text-xs font-semibold text-lilac-700 dark:text-lilac-300">
                        <Link to={`/billing/${inv.id}`} className="hover:underline">{inv.refCode}</Link>
                      </td>
                      <td className="table-td text-xs">{cl?.clientAlias ?? '—'}</td>
                      <td className="table-td text-xs">{formatDateSafe(inv.issueDate, settings.dateFormat)}</td>
                      <td className="table-td text-xs font-mono font-semibold">{formatCurrency(inv.totalInr, inv.currency)}</td>
                      <td className="table-td text-xs font-mono text-emerald-700 dark:text-emerald-400">{formatCurrency(getInvoicePaid(inv), inv.currency)}</td>
                      <td className="table-td text-xs font-mono font-semibold">{formatCurrency(getInvoiceBalance(inv), inv.currency)}</td>
                      <td className="table-td"><StatusBadge status={inv.status} /></td>
                      <td className="table-td text-right">
                        <Link to={`/billing/${inv.id}`} className="btn-ghost p-1.5" title="Open receipt">
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reminders' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Date</th>
                  <th className="table-th">Client Alias</th>
                  <th className="table-th">Related Ref</th>
                  <th className="table-th">Channel (Simulated)</th>
                  <th className="table-th">Message</th>
                  <th className="table-th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {reminders.map((r) => (
                  <tr key={r.id}>
                    <td className="table-td text-xs">{formatDateSafe(r.scheduledDate, settings.dateFormat)}</td>
                    <td className="table-td text-xs font-semibold">{clients.find((c) => c.id === r.clientId)?.clientAlias ?? '—'}</td>
                    <td className="table-td font-mono text-xs">{r.relatedRef}</td>
                    <td className="table-td text-xs">{r.channel}</td>
                    <td className="table-td text-xs text-slateBlue-600 dark:text-slateBlue-300 max-w-md truncate">{r.message}</td>
                    <td className="table-td"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Package Modal */}
      <Modal
        open={pkgModal}
        onClose={() => setPkgModal(false)}
        title="Issue Prepaid Session Package"
        subtitle="Optionally auto-generate a linked DEMO invoice."
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setPkgModal(false)}>Cancel</button>
            <button type="submit" form="pkg-form" className="btn-primary">Issue Package</button>
          </>
        }
      >
        <form id="pkg-form" onSubmit={handleCreatePackage} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Client Alias *</label>
            <select className="input" value={pkgForm.clientId} onChange={(e) => setPkgForm({ ...pkgForm, clientId: e.target.value })}>
              {clients.filter((c) => c.status !== 'Archived').map((c) => <option key={c.id} value={c.id}>{c.clientAlias}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Linked Service</label>
            <select className="input" value={pkgForm.serviceId} onChange={(e) => setPkgForm({ ...pkgForm, serviceId: e.target.value })}>
              {services.filter((s) => s.status === 'Active').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Package Name *</label>
            <input type="text" className="input" required value={pkgForm.packageName} onChange={(e) => setPkgForm({ ...pkgForm, packageName: e.target.value })} />
          </div>
          <div>
            <label className="label">Purchased Sessions *</label>
            <input type="number" min={1} max={100} className="input" required value={pkgForm.purchasedSessions} onChange={(e) => setPkgForm({ ...pkgForm, purchasedSessions: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Fee ({settings.currency}) *</label>
            <input type="number" min={0} className="input" required value={pkgForm.feeInr} onChange={(e) => setPkgForm({ ...pkgForm, feeInr: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Discount ({settings.currency})</label>
            <input type="number" min={0} className="input" value={pkgForm.discountInr} onChange={(e) => setPkgForm({ ...pkgForm, discountInr: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Expiry Date</label>
            <input type="date" className="input" value={pkgForm.expiryDate} onChange={(e) => setPkgForm({ ...pkgForm, expiryDate: e.target.value })} />
          </div>
          <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium text-slateBlue-700 dark:text-slateBlue-200">
            <input
              type="checkbox"
              checked={pkgForm.autoCreateInvoice}
              onChange={(e) => setPkgForm({ ...pkgForm, autoCreateInvoice: e.target.checked })}
              className="rounded border-slateBlue-300 text-lilac-600 focus:ring-lilac-500"
            />
            Automatically create & post linked DEMO invoice
          </label>
        </form>
      </Modal>

      {/* Invoice Modal */}
      <Modal
        open={invModal}
        onClose={() => setInvModal(false)}
        title="Create Standalone DEMO Invoice"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setInvModal(false)}>Cancel</button>
            <button type="submit" form="inv-form" className="btn-primary">Post Invoice</button>
          </>
        }
      >
        <form id="inv-form" onSubmit={handleCreateInvoice} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Client Alias</label>
            <select className="input" value={invForm.clientId} onChange={(e) => setInvForm({ ...invForm, clientId: e.target.value })}>
              {clients.filter((c) => c.status !== 'Archived').map((c) => <option key={c.id} value={c.id}>{c.clientAlias}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Line Item Description</label>
            <input type="text" className="input" required value={invForm.description} onChange={(e) => setInvForm({ ...invForm, description: e.target.value })} />
          </div>
          <div>
            <label className="label">Qty</label>
            <input type="number" min={1} className="input" required value={invForm.qty} onChange={(e) => setInvForm({ ...invForm, qty: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Unit Price ({settings.currency})</label>
            <input type="number" min={0} className="input" required value={invForm.unitPriceInr} onChange={(e) => setInvForm({ ...invForm, unitPriceInr: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Discount</label>
            <input type="number" min={0} className="input" value={invForm.discountInr} onChange={(e) => setInvForm({ ...invForm, discountInr: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Due Date</label>
            <input type="date" className="input" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Reminder Modal */}
      <Modal
        open={remModal}
        onClose={() => setRemModal(false)}
        title="Simulate Review / Billing Reminder"
        subtitle="Transparent local demonstration event — no external SMS/WhatsApp/Email is sent."
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setRemModal(false)}>Cancel</button>
            <button type="submit" form="rem-form" className="btn-primary">Log Simulated Send</button>
          </>
        }
      >
        <form id="rem-form" onSubmit={handleSendReminder} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Client Alias</label>
              <select className="input" value={remForm.clientId} onChange={(e) => setRemForm({ ...remForm, clientId: e.target.value })}>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.clientAlias}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Channel (Demo)</label>
              <select className="input" value={remForm.channel} onChange={(e) => setRemForm({ ...remForm, channel: e.target.value as ReminderChannel })}>
                <option value="Demo WhatsApp">Demo WhatsApp</option>
                <option value="Demo SMS">Demo SMS</option>
                <option value="Demo Email">Demo Email</option>
                <option value="Desk Note">Desk Note</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Related Reference</label>
            <input type="text" className="input" value={remForm.relatedRef} onChange={(e) => setRemForm({ ...remForm, relatedRef: e.target.value })} />
          </div>
          <div>
            <label className="label">Message Text</label>
            <textarea className="input min-h-[75px]" required value={remForm.message} onChange={(e) => setRemForm({ ...remForm, message: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
