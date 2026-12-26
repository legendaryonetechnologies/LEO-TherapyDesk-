import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Printer, PlusCircle, Ban, RotateCcw } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { exportInvoiceReceiptPdf } from '@/lib/exportUtils';
import { formatCurrency, formatDateSafe, getInvoiceBalance, getInvoicePaid, todayIso } from '@/lib/utils';
import type { PaymentMethod } from '@/types/domain';
import { BrandLogo, Modal, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsAndHistory } from '@/components/CommentsAndHistory';

export function InvoiceDetailPage() {
  const { id } = useParams();
  const pushToast = useToastStore((s) => s.push);
  const { activeRole, invoices, clients, settings, recordPayment, reversePayment, postInvoice, voidInvoice } = useAppStore();

  const [payOpen, setPayOpen] = useState(false);
  const invoice = invoices.find((i) => i.id === id);
  const [payForm, setPayForm] = useState({
    amountInr: invoice ? getInvoiceBalance(invoice) : 0,
    date: todayIso(),
    method: 'UPI (Demo)' as PaymentMethod,
    referenceNote: '',
  });

  if (!invoice) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm font-semibold">Invoice not found.</p>
        <Link to="/billing" className="btn-primary mt-4 text-xs">Back to Plans & Billing</Link>
      </div>
    );
  }

  const client = clients.find((c) => c.id === invoice.clientId);
  const paid = getInvoicePaid(invoice);
  const balance = getInvoiceBalance(invoice);

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordPayment(invoice.id, payForm);
    if (!res.ok) return pushToast('error', 'Payment rejected', res.error);
    pushToast('success', 'Demo payment recorded', formatCurrency(payForm.amountInr, invoice.currency));
    setPayOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="no-print">
        <PageHeader
          title={`Invoice ${invoice.refCode}`}
          badge={
            <>
              <StatusBadge status={invoice.status} />
              <span className="badge bg-rose-50 text-rose-700 ring-1 ring-rose-200 text-[10px]">DEMO RECEIPT</span>
            </>
          }
          subtitle={`Client: ${client?.clientAlias ?? '—'} · Issued ${formatDateSafe(invoice.issueDate, settings.dateFormat)}`}
          actions={
            <>
              <Link to="/billing" className="btn-secondary text-xs py-2"><ArrowLeft className="h-3.5 w-3.5" /> Back</Link>
              <button type="button" className="btn-secondary text-xs py-2" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button
                type="button"
                className="btn-secondary text-xs py-2"
                onClick={() => exportInvoiceReceiptPdf(invoice, client, settings)}
              >
                <Download className="h-3.5 w-3.5" /> PDF Receipt
              </button>
              {invoice.status === 'Draft' && can(activeRole, 'edit_billing') && (
                <button
                  type="button"
                  className="btn-primary text-xs py-2"
                  onClick={() => {
                    postInvoice(invoice.id);
                    pushToast('success', 'Invoice posted');
                  }}
                >
                  Post Invoice
                </button>
              )}
              {balance > 0 && !['Voided', 'Reversed', 'Draft'].includes(invoice.status) && can(activeRole, 'record_payments') && (
                <button
                  type="button"
                  className="btn-primary text-xs py-2"
                  onClick={() => {
                    setPayForm((f) => ({ ...f, amountInr: balance }));
                    setPayOpen(true);
                  }}
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Record Demo Payment
                </button>
              )}
            </>
          }
        />
      </div>

      {/* Printable Receipt Card */}
      <div className="card print-card p-6 relative overflow-hidden">
        <div className="pointer-events-none select-none absolute right-6 top-16 -rotate-12 text-5xl font-black tracking-widest text-lilac-200/40 dark:text-lilac-900/30">
          DEMO ONLY
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-lilac-200 dark:border-slateBlue-800 pb-5">
          <div>
            <BrandLogo />
            <div className="mt-3 text-xs text-slateBlue-600 dark:text-slateBlue-300 space-y-0.5">
              <div className="font-semibold text-slateBlue-900 dark:text-white">{settings.businessName}</div>
              <div>{settings.address}</div>
              <div>{settings.phone} · {settings.email}</div>
            </div>
          </div>
          <div className="sm:text-right text-xs space-y-1">
            <div className="text-lg font-bold font-mono text-lilac-700 dark:text-lilac-300">{invoice.refCode}</div>
            <div>Client Alias: <strong>{client?.clientAlias ?? '—'}</strong></div>
            <div>Guardian Alias: <strong>{client?.guardianAlias ?? '—'}</strong></div>
            <div>Issue Date: {formatDateSafe(invoice.issueDate, settings.dateFormat)}</div>
            <div>Due Date: {formatDateSafe(invoice.dueDate, settings.dateFormat)}</div>
          </div>
        </div>

        <div className="overflow-x-auto mt-5">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="table-th">Description</th>
                <th className="table-th text-right">Qty</th>
                <th className="table-th text-right">Unit Price</th>
                <th className="table-th text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
              {invoice.lineItems.map((li) => (
                <tr key={li.id}>
                  <td className="table-td text-xs font-medium">{li.description}</td>
                  <td className="table-td text-xs font-mono text-right">{li.qty}</td>
                  <td className="table-td text-xs font-mono text-right">{formatCurrency(li.unitPriceInr, invoice.currency)}</td>
                  <td className="table-td text-xs font-mono font-semibold text-right">{formatCurrency(li.amountInr, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-end">
          <div className="w-full sm:w-72 space-y-1.5 text-xs">
            <div className="flex justify-between"><span>Subtotal</span><span className="font-mono">{formatCurrency(invoice.subtotalInr, invoice.currency)}</span></div>
            <div className="flex justify-between"><span>Discount</span><span className="font-mono">-{formatCurrency(invoice.discountInr, invoice.currency)}</span></div>
            <div className="flex justify-between"><span>Demo Tax ({invoice.taxPercent}%)</span><span className="font-mono">{formatCurrency(invoice.taxInr, invoice.currency)}</span></div>
            <div className="flex justify-between border-t border-lilac-200 dark:border-slateBlue-700 pt-2 text-sm font-bold">
              <span>Total</span><span className="font-mono">{formatCurrency(invoice.totalInr, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
              <span>Paid (Local Demo)</span><span className="font-mono">{formatCurrency(paid, invoice.currency)}</span>
            </div>
            <div className="flex justify-between font-bold text-amber-700 dark:text-amber-400">
              <span>Balance Due</span><span className="font-mono">{formatCurrency(balance, invoice.currency)}</span>
            </div>
          </div>
        </div>

        {/* Payments Ledger */}
        <div className="mt-6 pt-5 border-t border-lilac-100 dark:border-slateBlue-800">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slateBlue-500">Payment Entries (Simulated Local Ledger)</h3>
            {can(activeRole, 'void_billing') && !['Voided', 'Reversed'].includes(invoice.status) && (
              <button
                type="button"
                className="btn-ghost text-xs text-rose-600 py-1 px-2 no-print"
                onClick={() => {
                  voidInvoice(invoice.id, 'Voided in demonstration workspace');
                  pushToast('warning', 'Invoice voided', invoice.refCode);
                }}
              >
                <Ban className="h-3.5 w-3.5" /> Void Invoice
              </button>
            )}
          </div>
          {invoice.payments.length === 0 ? (
            <p className="text-xs text-slateBlue-500">No payments recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {invoice.payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-lilac-100 dark:border-slateBlue-800 px-3 py-2 text-xs">
                  <div>
                    <span className="font-mono font-semibold">{p.refCode}</span> · {formatDateSafe(p.date, settings.dateFormat)} · {p.method}
                    <span className="ml-2 text-slateBlue-400">({p.referenceNote})</span>
                    {p.reversed && <span className="ml-2 badge bg-rose-50 text-rose-700 text-[10px]">Reversed</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-mono font-bold ${p.reversed ? 'line-through text-slateBlue-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {formatCurrency(p.amountInr, invoice.currency)}
                    </span>
                    {!p.reversed && can(activeRole, 'void_billing') && (
                      <button
                        type="button"
                        className="btn-ghost p-1 text-rose-500 no-print"
                        title="Reverse payment"
                        onClick={() => {
                          reversePayment(invoice.id, p.id, 'Reversed by accounts demo user.');
                          pushToast('warning', 'Payment reversed', p.refCode);
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="mt-6 text-[10px] text-slateBlue-400 border-t border-lilac-100 dark:border-slateBlue-800 pt-3">
          {settings.invoiceFooter}
        </p>
      </div>

      <div className="no-print">
        <CommentsAndHistory entityType="Invoice" entityId={invoice.id} revisions={invoice.revisions} />
      </div>

      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Record Local Demo Payment"
        subtitle="Simulated accounting entry only — no real money transfer occurs."
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setPayOpen(false)}>Cancel</button>
            <button type="submit" form="pay-form" className="btn-primary">Record Entry</button>
          </>
        }
      >
        <form id="pay-form" onSubmit={handleRecordPayment} className="space-y-3">
          <div>
            <label className="label">Amount ({invoice.currency}) — Max {formatCurrency(balance, invoice.currency)}</label>
            <input type="number" step="0.01" min={0.01} max={balance} className="input" required value={payForm.amountInr} onChange={(e) => setPayForm({ ...payForm, amountInr: Number(e.target.value) })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date</label>
              <input type="date" className="input" required value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })} />
            </div>
            <div>
              <label className="label">Method (Demo)</label>
              <select className="input" value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value as PaymentMethod })}>
                <option value="UPI (Demo)">UPI (Demo)</option>
                <option value="Bank Transfer (Demo)">Bank Transfer (Demo)</option>
                <option value="Card (Demo)">Card (Demo)</option>
                <option value="Cash (Demo)">Cash (Demo)</option>
                <option value="Cheque (Demo)">Cheque (Demo)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Reference Note</label>
            <input type="text" className="input" placeholder="e.g. DEMO-UPI-001" value={payForm.referenceNote} onChange={(e) => setPayForm({ ...payForm, referenceNote: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
