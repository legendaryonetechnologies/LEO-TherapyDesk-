import React, { useState } from 'react';
import { Save, Download, Upload, RotateCcw, ShieldCheck, Check, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can, getAllPermissionActions, ROLES } from '@/lib/permissions';
import { validateBackupDatabase } from '@/lib/businessRules';
import { downloadTextFile } from '@/lib/exportUtils';
import { cn, todayIso } from '@/lib/utils';
import { ConfirmDialog, DemoBanner, PageHeader } from '@/components/ui/Primitives';

export function SettingsPage() {
  const pushToast = useToastStore((s) => s.push);
  const {
    activeRole,
    theme,
    setTheme,
    settings,
    updateSettings,
    exportBackupJson,
    restoreBackup,
    resetDemoData,
  } = useAppStore();

  const [tab, setTab] = useState<'profile' | 'rules' | 'dictionaries' | 'roles' | 'data'>('profile');
  const [form, setForm] = useState(settings);
  const [resetOpen, setResetOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<{ raw: unknown; summary: string } | null>(null);

  const canEdit = can(activeRole, 'edit_settings');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    pushToast('success', 'Settings saved', 'Changes persist in your browser storage.');
  };

  const handleExportBackup = () => {
    const json = exportBackupJson();
    downloadTextFile(`LEO_TherapyDesk_Backup_${todayIso()}.json`, json, 'application/json');
    pushToast('success', 'Backup exported', 'Saved JSON snapshot locally.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const check = validateBackupDatabase(parsed);
        if (!check.valid) {
          pushToast('error', 'Invalid backup file', check.errors[0]);
          return;
        }
        const s = check.summary!;
        setImportPreview({
          raw: parsed,
          summary: `${s.clients} clients, ${s.therapists} therapists, ${s.sessions} sessions, ${s.assessments} assessments, ${s.packages} packages, ${s.invoices} invoices.`,
        });
      } catch {
        pushToast('error', 'Invalid JSON', 'Could not parse the selected backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div>
      <PageHeader
        title="Practice Settings & Data Controls"
        subtitle="Configure business profile, scheduling rules, dictionaries, role matrix and local browser backups."
      />

      <DemoBanner text="Frontend-only configuration. Role permissions and backups operate strictly inside your browser — not production authentication or encrypted storage." />

      <div className="mb-4 inline-flex rounded-xl bg-white dark:bg-surface-darkCard p-1 border border-lilac-200/70 dark:border-slateBlue-800 flex-wrap">
        {[
          { id: 'profile', label: 'Business Profile & Print' },
          { id: 'rules', label: 'Scheduling & Rules' },
          { id: 'dictionaries', label: 'Labels & Dictionaries' },
          { id: 'roles', label: 'Role Matrix (Demo)' },
          { id: 'data', label: 'Backup & Reset' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors',
              tab === t.id ? 'bg-lilac-600 text-white shadow-sm' : 'text-slateBlue-600 hover:bg-lilac-50 dark:text-slateBlue-300'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(tab === 'profile' || tab === 'rules' || tab === 'dictionaries') && (
        <form onSubmit={handleSave} className="card p-5 space-y-5">
          {tab === 'profile' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Business / Practice Name</label>
                <input type="text" className="input" disabled={!canEdit} value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} />
              </div>
              <div>
                <label className="label">Phone (Demo)</label>
                <input type="text" className="input" disabled={!canEdit} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="label">Email (Demo)</label>
                <input type="email" className="input" disabled={!canEdit} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Address (Appears on DEMO receipts)</label>
                <input type="text" className="input" disabled={!canEdit} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div>
                <label className="label">Currency</label>
                <select className="input" disabled={!canEdit} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div>
                <label className="label">Date Display Format</label>
                <select className="input" disabled={!canEdit} value={form.dateFormat} onChange={(e) => setForm({ ...form, dateFormat: e.target.value as typeof form.dateFormat })}>
                  <option value="dd MMM yyyy">26 Dec 2026</option>
                  <option value="dd/MM/yyyy">26/12/2026</option>
                  <option value="yyyy-MM-dd">2026-12-26</option>
                </select>
              </div>
              <div>
                <label className="label">Appearance Theme</label>
                <select className="input" value={theme} onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}>
                  <option value="light">Light (Lilac & White)</option>
                  <option value="dark">Dark Mode</option>
                </select>
              </div>
              <div>
                <label className="label">Demo Tax Rate (%)</label>
                <input type="number" min={0} max={28} step="0.5" className="input" disabled={!canEdit} value={form.demoTaxPercent} onChange={(e) => setForm({ ...form, demoTaxPercent: Number(e.target.value) })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Printable Receipt Footer</label>
                <textarea className="input min-h-[70px]" disabled={!canEdit} value={form.invoiceFooter} onChange={(e) => setForm({ ...form, invoiceFooter: e.target.value })} />
              </div>
            </div>
          )}

          {tab === 'rules' && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label">Working Hours Start</label><input type="time" className="input" disabled={!canEdit} value={form.workingHoursStart} onChange={(e) => setForm({ ...form, workingHoursStart: e.target.value })} /></div>
                <div><label className="label">Working Hours End</label><input type="time" className="input" disabled={!canEdit} value={form.workingHoursEnd} onChange={(e) => setForm({ ...form, workingHoursEnd: e.target.value })} /></div>
                <div>
                  <label className="label">Low Package Balance Threshold</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    className="input"
                    disabled={!canEdit}
                    value={form.notifications.lowPackageBalanceThreshold}
                    onChange={(e) => setForm({ ...form, notifications: { ...form.notifications, lowPackageBalanceThreshold: Number(e.target.value) } })}
                  />
                </div>
                <div>
                  <label className="label">Branches (Comma-separated)</label>
                  <input
                    type="text"
                    className="input"
                    disabled={!canEdit}
                    value={form.branches.join(', ')}
                    onChange={(e) => setForm({ ...form, branches: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                  />
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t border-lilac-100 dark:border-slateBlue-800">
                {[
                  { key: 'enableConflictCheck', label: 'Block overlapping therapist or client session bookings' },
                  { key: 'enableCapacityCheck', label: 'Warn when therapist reaches daily session capacity' },
                  { key: 'requireConsentForSession', label: 'Block booking when client consent status is Withdrawn' },
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={Boolean(form[opt.key as keyof typeof form])}
                      onChange={(e) => setForm({ ...form, [opt.key]: e.target.checked })}
                      className="rounded border-slateBlue-300 text-lilac-600 focus:ring-lilac-500"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {tab === 'dictionaries' && (
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  { key: 'specialtyLabels', label: 'Specialty Labels (comma-separated)' },
                  { key: 'assessmentLabels', label: 'Assessment Labels (comma-separated)' },
                  { key: 'goalLabels', label: 'Progress Goal Labels (comma-separated)' },
                  { key: 'units', label: 'Measurement Units (comma-separated)' },
                  { key: 'contactLabels', label: 'Contact Labels (comma-separated)' },
                  { key: 'rooms', label: 'Room / Desk Labels (comma-separated)' },
                ] as const
              ).map((d) => (
                <div key={d.key}>
                  <label className="label">{d.label}</label>
                  <textarea
                    className="input min-h-[75px] text-xs"
                    disabled={!canEdit}
                    value={form.dictionaries[d.key].join(', ')}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        dictionaries: {
                          ...form.dictionaries,
                          [d.key]: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {canEdit && (
            <div className="flex justify-end pt-3 border-t border-lilac-100 dark:border-slateBlue-800">
              <button type="submit" className="btn-primary text-xs">
                <Save className="h-3.5 w-3.5" /> Save Configuration
              </button>
            </div>
          )}
        </form>
      )}

      {tab === 'roles' && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-lilac-100 dark:border-slateBlue-800 flex items-center gap-2 text-xs text-slateBlue-600 dark:text-slateBlue-300">
            <ShieldCheck className="h-4 w-4 text-lilac-600" />
            Simulated frontend role permissions matrix — use the role switcher in the top header to test access.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Permission Action</th>
                  {ROLES.map((r) => (
                    <th key={r.id} className="table-th text-center">{r.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {getAllPermissionActions().map((p) => (
                  <tr key={p.action}>
                    <td className="table-td text-xs font-medium">
                      <span className="text-[10px] uppercase text-slateBlue-400 mr-2">{p.group}</span>
                      {p.label}
                    </td>
                    {ROLES.map((r) => {
                      const allowed = can(r.id, p.action);
                      return (
                        <td key={r.id} className="table-td text-center">
                          {allowed ? (
                            <Check className="inline h-4 w-4 text-emerald-600" />
                          ) : (
                            <X className="inline h-4 w-4 text-slateBlue-300 dark:text-slateBlue-700" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="card p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold">Export JSON Backup</h3>
              <p className="mt-1 text-xs text-slateBlue-500">Download a complete snapshot of your browser-stored synthetic database.</p>
            </div>
            <button type="button" className="btn-primary text-xs" onClick={handleExportBackup}>
              <Download className="h-3.5 w-3.5" /> Download Backup JSON
            </button>
          </div>

          <div className="card p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold">Restore from Backup</h3>
              <p className="mt-1 text-xs text-slateBlue-500">Validates schema & foreign-key references before replacing existing data.</p>
            </div>
            <label className="btn-secondary text-xs cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Select Backup File
              <input type="file" accept=".json,application/json" className="hidden" onChange={handleImportFile} />
            </label>
          </div>

          <div className="card p-5 flex flex-col justify-between gap-4 border-rose-200 dark:border-rose-900/50">
            <div>
              <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">Reset Demo Data</h3>
              <p className="mt-1 text-xs text-slateBlue-500">Discards local edits and restores the original seeded demonstration workspace.</p>
            </div>
            <button type="button" className="btn-danger text-xs" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Workspace
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title="Confirm Backup Restore"
        message={`Backup validated successfully: ${importPreview?.summary ?? ''} Replace current local browser data with this backup?`}
        confirmLabel="Restore Backup"
        onConfirm={() => {
          if (!importPreview) return;
          const res = restoreBackup(importPreview.raw);
          if (!res.ok) return pushToast('error', 'Restore aborted', res.error);
          pushToast('success', 'Backup restored', 'All collections loaded safely.');
        }}
      />

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Demo Data?"
        message="This will permanently clear all local changes you made in this browser and reload the default synthetic seed data for LEO TherapyDesk."
        confirmLabel="Yes, Reset Data"
        danger
        onConfirm={() => {
          resetDemoData();
          pushToast('info', 'Demo data reset', 'Workspace restored to default seeded records.');
        }}
      />
    </div>
  );
}
