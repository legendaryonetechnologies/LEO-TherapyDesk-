import React, { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, Users, Archive, RotateCcw, Eye, Edit2 } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { exportToCsv, exportToExcel } from '@/lib/exportUtils';
import { formatDateSafe, getPackageRemaining } from '@/lib/utils';
import type { Client, ConsentStatus, ClientStatus } from '@/types/domain';
import { ConfirmDialog, DemoBanner, EmptyState, Modal, PageHeader, StatusBadge } from '@/components/ui/Primitives';

const EMPTY_FORM = {
  clientAlias: '',
  ageBand: '4–6 yrs',
  guardianAlias: '',
  contactLabel: 'Mobile - Primary (Demo)',
  contactValue: '',
  referralNote: '',
  consentStatus: 'Pending' as ConsentStatus,
  branch: '',
  status: 'Active' as ClientStatus,
  notes: '',
};

export function ClientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pushToast = useToastStore((s) => s.push);
  const { activeRole, clients, sessions, packages, settings, addClient, updateClient, archiveClient } = useAppStore();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [consentFilter, setConsentFilter] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'updatedAt' | 'clientAlias' | 'refCode'>('updatedAt');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM, branch: settings.branches[0] ?? '' });
  const [archiveTarget, setArchiveTarget] = useState<Client | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1' && can(activeRole, 'edit_clients')) {
      openCreate();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients
      .filter((c) => {
        if (statusFilter === 'ALL' && c.status === 'Archived') return false;
        if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
        if (consentFilter !== 'ALL' && c.consentStatus !== consentFilter) return false;
        if (branchFilter !== 'ALL' && c.branch !== branchFilter) return false;
        if (q) {
          return (
            c.clientAlias.toLowerCase().includes(q) ||
            c.guardianAlias.toLowerCase().includes(q) ||
            c.refCode.toLowerCase().includes(q) ||
            c.referralNote.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'clientAlias') return a.clientAlias.localeCompare(b.clientAlias);
        if (sortBy === 'refCode') return a.refCode.localeCompare(b.refCode);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [clients, query, statusFilter, consentFilter, branchFilter, sortBy]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      ageBand: settings.dictionaries.ageBands[1] ?? '4–6 yrs',
      contactLabel: settings.dictionaries.contactLabels[0] ?? 'Mobile - Primary (Demo)',
      branch: settings.branches[0] ?? '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setForm({
      clientAlias: c.clientAlias,
      ageBand: c.ageBand,
      guardianAlias: c.guardianAlias,
      contactLabel: c.contactLabel,
      contactValue: c.contactValue,
      referralNote: c.referralNote,
      consentStatus: c.consentStatus,
      branch: c.branch,
      status: c.status,
      notes: c.notes,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.clientAlias.trim() || !form.guardianAlias.trim()) {
      pushToast('error', 'Required fields missing', 'Client alias and guardian alias are required.');
      return;
    }
    if (editing) {
      const res = updateClient(editing.id, form, 'Edited client & guardian registry details.');
      if (!res.ok) return pushToast('error', 'Update failed', res.error);
      pushToast('success', 'Profile updated', `${form.clientAlias} saved.`);
    } else {
      const res = addClient(form);
      if (!res.ok) return pushToast('error', 'Creation failed', res.error);
      pushToast('success', 'Client registered', `${res.data?.refCode} · ${form.clientAlias}`);
    }
    setModalOpen(false);
  };

  const exportRows = () =>
    filtered.map((c) => ({
      RefCode: c.refCode,
      ClientAlias: c.clientAlias,
      AgeBand: c.ageBand,
      GuardianAlias: c.guardianAlias,
      ContactLabel: c.contactLabel,
      ContactDemo: c.contactValue,
      ConsentStatus: c.consentStatus,
      Branch: c.branch,
      Status: c.status,
      ReferralNote: c.referralNote,
      UpdatedAt: formatDateSafe(c.updatedAt, settings.dateFormat),
    }));

  return (
    <div>
      <PageHeader
        title="Client & Guardian Registry"
        subtitle="Synthetic fictional learner/client alias profiles linked to sessions, assessments and packages."
        actions={
          <>
            {can(activeRole, 'export_data') && (
              <>
                <button
                  type="button"
                  className="btn-secondary text-xs py-2"
                  onClick={() => exportToCsv('LEO_TherapyDesk_Clients_DEMO.csv', exportRows())}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  type="button"
                  className="btn-secondary text-xs py-2"
                  onClick={() => exportToExcel('LEO_TherapyDesk_Clients_DEMO.xlsx', 'Clients', exportRows())}
                >
                  <Download className="h-3.5 w-3.5" /> Excel
                </button>
              </>
            )}
            {can(activeRole, 'edit_clients') && (
              <button type="button" className="btn-primary text-xs py-2" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Register Client Alias
              </button>
            )}
          </>
        }
      />

      <DemoBanner text="Do not enter real names, child identifiers, medical histories, or personal contact numbers. Use fictional aliases only." />

      {/* Filters */}
      <div className="card p-3.5 mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slateBlue-400" />
          <input
            type="text"
            className="input pl-9 py-1.5"
            placeholder="Search alias, guardian, ref code..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="input w-auto py-1.5 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">Active / Non-Archived</option>
          <option value="Active">Active</option>
          <option value="On Hold">On Hold</option>
          <option value="Inactive">Inactive</option>
          <option value="Archived">Archived</option>
        </select>
        <select className="input w-auto py-1.5 text-xs" value={consentFilter} onChange={(e) => setConsentFilter(e.target.value)}>
          <option value="ALL">All Consent States</option>
          <option value="Granted">Granted</option>
          <option value="Pending">Pending</option>
          <option value="Under Review">Under Review</option>
          <option value="Withdrawn">Withdrawn</option>
          <option value="Expired">Expired</option>
        </select>
        <select className="input w-auto py-1.5 text-xs" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
          <option value="ALL">All Branches</option>
          {settings.branches.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
        <select className="input w-auto py-1.5 text-xs" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
          <option value="updatedAt">Sort: Recently Updated</option>
          <option value="clientAlias">Sort: Alias (A–Z)</option>
          <option value="refCode">Sort: Ref Code</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching client profiles"
              description="Try adjusting your filters or register a new synthetic client alias."
              action={
                can(activeRole, 'edit_clients') && (
                  <button type="button" className="btn-primary text-xs" onClick={openCreate}>
                    <Plus className="h-3.5 w-3.5" /> Register Client Alias
                  </button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Ref ID</th>
                  <th className="table-th">Client Alias</th>
                  <th className="table-th">Age Band</th>
                  <th className="table-th">Guardian Alias</th>
                  <th className="table-th">Contact Label</th>
                  <th className="table-th">Consent</th>
                  <th className="table-th">Attendance / Packs</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Updated</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800/70">
                {filtered.map((c) => {
                  const clSessions = sessions.filter((s) => s.clientId === c.id && !s.archived);
                  const clCredits = packages
                    .filter((p) => p.clientId === c.id && p.status === 'Active')
                    .reduce((sum, p) => sum + getPackageRemaining(p), 0);
                  return (
                    <tr key={c.id} className="hover:bg-lilac-50/40 dark:hover:bg-surface-darkSubtle/40">
                      <td className="table-td font-mono text-xs text-slateBlue-500">{c.refCode}</td>
                      <td className="table-td">
                        <Link to={`/clients/${c.id}`} className="font-semibold text-slateBlue-900 dark:text-white hover:text-lilac-700">
                          {c.clientAlias}
                        </Link>
                        <div className="text-[11px] text-slateBlue-500 truncate max-w-[200px]">{c.branch}</div>
                      </td>
                      <td className="table-td text-xs">{c.ageBand}</td>
                      <td className="table-td text-xs">{c.guardianAlias}</td>
                      <td className="table-td">
                        <div className="text-xs font-medium">{c.contactLabel}</div>
                        <div className="text-[11px] text-slateBlue-400 font-mono">{c.contactValue || '—'}</div>
                      </td>
                      <td className="table-td"><StatusBadge status={c.consentStatus} /></td>
                      <td className="table-td text-xs">
                        <div>{clSessions.length} session(s)</div>
                        <div className="text-[11px] text-lilac-700 dark:text-lilac-300">{clCredits} credit(s) left</div>
                      </td>
                      <td className="table-td"><StatusBadge status={c.status} /></td>
                      <td className="table-td text-xs text-slateBlue-500">{formatDateSafe(c.updatedAt, settings.dateFormat)}</td>
                      <td className="table-td text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link to={`/clients/${c.id}`} className="btn-ghost p-1.5" title="View details">
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          {can(activeRole, 'edit_clients') && (
                            <button type="button" className="btn-ghost p-1.5" onClick={() => openEdit(c)} title="Edit">
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can(activeRole, 'archive_clients') && (
                            <button
                              type="button"
                              className="btn-ghost p-1.5"
                              onClick={() => setArchiveTarget(c)}
                              title={c.status === 'Archived' ? 'Restore' : 'Archive'}
                            >
                              {c.status === 'Archived' ? <RotateCcw className="h-3.5 w-3.5 text-emerald-600" /> : <Archive className="h-3.5 w-3.5 text-rose-500" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.refCode}` : 'Register Synthetic Client & Guardian Alias'}
        subtitle="Fictional demo records only — no real personal or medical identifiers."
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" form="client-form" className="btn-primary">
              {editing ? 'Save Changes' : 'Create Profile'}
            </button>
          </>
        }
      >
        <form id="client-form" onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Client Alias *</label>
            <input
              type="text"
              className="input"
              required
              placeholder="e.g. Learner Maya-S"
              value={form.clientAlias}
              onChange={(e) => setForm({ ...form, clientAlias: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Age Band *</label>
            <select className="input" value={form.ageBand} onChange={(e) => setForm({ ...form, ageBand: e.target.value })}>
              {settings.dictionaries.ageBands.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Guardian Alias *</label>
            <input
              type="text"
              className="input"
              required
              placeholder="e.g. Guardian Ramesh-S"
              value={form.guardianAlias}
              onChange={(e) => setForm({ ...form, guardianAlias: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Contact Label</label>
            <select className="input" value={form.contactLabel} onChange={(e) => setForm({ ...form, contactLabel: e.target.value })}>
              {settings.dictionaries.contactLabels.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Demo Contact Value (Optional)</label>
            <input
              type="text"
              className="input"
              placeholder="+91 90000 00000 (fictional)"
              value={form.contactValue}
              onChange={(e) => setForm({ ...form, contactValue: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Consent Status</label>
            <select className="input" value={form.consentStatus} onChange={(e) => setForm({ ...form, consentStatus: e.target.value as ConsentStatus })}>
              <option value="Pending">Pending</option>
              <option value="Granted">Granted</option>
              <option value="Under Review">Under Review</option>
              <option value="Withdrawn">Withdrawn</option>
              <option value="Expired">Expired</option>
            </select>
          </div>
          <div>
            <label className="label">Branch (Demo Location)</label>
            <select className="input" value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })}>
              {settings.branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Profile Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ClientStatus })}>
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Referral Note</label>
            <textarea
              className="input min-h-[70px]"
              placeholder="Administrative referral source or intake desk note (synthetic)..."
              value={form.referralNote}
              onChange={(e) => setForm({ ...form, referralNote: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Internal Desk Notes</label>
            <input
              type="text"
              className="input"
              placeholder="Preferred scheduling window, room note, etc."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title={archiveTarget?.status === 'Archived' ? 'Restore Client Profile' : 'Archive Client Profile'}
        message={
          archiveTarget?.status === 'Archived'
            ? `Restore ${archiveTarget.clientAlias} back to Active status?`
            : `Archive ${archiveTarget?.clientAlias}? Historical sessions, assessments and invoices will remain preserved.`
        }
        confirmLabel={archiveTarget?.status === 'Archived' ? 'Restore' : 'Archive'}
        danger={archiveTarget?.status !== 'Archived'}
        onConfirm={() => {
          if (!archiveTarget) return;
          const isRestore = archiveTarget.status === 'Archived';
          archiveClient(archiveTarget.id, isRestore);
          pushToast('success', isRestore ? 'Profile restored' : 'Profile archived', archiveTarget.refCode);
        }}
      />
    </div>
  );
}
