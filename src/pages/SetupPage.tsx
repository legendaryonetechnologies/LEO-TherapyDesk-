import React, { useState } from 'react';
import { Plus, Edit2, Archive, RotateCcw, Calendar, Briefcase, Users } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { can } from '@/lib/permissions';
import { cn, formatCurrency } from '@/lib/utils';
import type { Therapist, TherapyService, TherapistStatus, WeeklyAvailabilitySlot } from '@/types/domain';
import { DemoBanner, Modal, PageHeader, StatusBadge } from '@/components/ui/Primitives';

const DAYS: WeeklyAvailabilitySlot['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function SetupPage() {
  const pushToast = useToastStore((s) => s.push);
  const {
    activeRole,
    therapists,
    services,
    settings,
    addTherapist,
    updateTherapist,
    archiveTherapist,
    addService,
    updateService,
    archiveService,
  } = useAppStore();

  const [tab, setTab] = useState<'therapists' | 'services' | 'matrix'>('therapists');

  // Therapist modal
  const [thModal, setThModal] = useState(false);
  const [editTh, setEditTh] = useState<Therapist | null>(null);
  const [thForm, setThForm] = useState({
    name: '',
    specialtyLabel: settings.dictionaries.specialtyLabels[0] ?? 'Speech & Language',
    availabilitySummary: 'Mon–Fri · 09:00–16:30',
    branch: settings.branches[0] ?? '',
    maxDailySessions: 6,
    emailAlias: '',
    status: 'Active' as TherapistStatus,
  });

  // Service modal
  const [svModal, setSvModal] = useState(false);
  const [editSv, setEditSv] = useState<TherapyService | null>(null);
  const [svForm, setSvForm] = useState({
    name: '',
    specialtyLabel: settings.dictionaries.specialtyLabels[0] ?? 'Speech & Language',
    durationMinutes: 45,
    priceInr: 1200,
    capacity: 1,
    description: '',
    status: 'Active' as 'Active' | 'Archived',
  });

  const canEdit = can(activeRole, 'edit_setup');

  const openAddTherapist = () => {
    setEditTh(null);
    setThForm({
      name: '',
      specialtyLabel: settings.dictionaries.specialtyLabels[0] ?? 'Speech & Language',
      availabilitySummary: 'Mon–Fri · 09:00–16:30',
      branch: settings.branches[0] ?? '',
      maxDailySessions: 6,
      emailAlias: '',
      status: 'Active',
    });
    setThModal(true);
  };

  const openEditTherapist = (t: Therapist) => {
    setEditTh(t);
    setThForm({
      name: t.name,
      specialtyLabel: t.specialtyLabel,
      availabilitySummary: t.availabilitySummary,
      branch: t.branch,
      maxDailySessions: t.maxDailySessions,
      emailAlias: t.emailAlias,
      status: t.status,
    });
    setThModal(true);
  };

  const saveTherapist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!thForm.name.trim()) return pushToast('error', 'Name required');
    if (editTh) {
      updateTherapist(editTh.id, thForm);
      pushToast('success', 'Therapist updated', thForm.name);
    } else {
      addTherapist({
        ...thForm,
        weeklySlots: [
          { day: 'Mon', start: '09:00', end: '16:30', capacity: thForm.maxDailySessions },
          { day: 'Wed', start: '09:00', end: '16:30', capacity: thForm.maxDailySessions },
          { day: 'Fri', start: '09:00', end: '16:30', capacity: thForm.maxDailySessions },
        ],
      });
      pushToast('success', 'Therapist added', thForm.name);
    }
    setThModal(false);
  };

  const openAddService = () => {
    setEditSv(null);
    setSvForm({
      name: '',
      specialtyLabel: settings.dictionaries.specialtyLabels[0] ?? 'Speech & Language',
      durationMinutes: 45,
      priceInr: 1200,
      capacity: 1,
      description: '',
      status: 'Active',
    });
    setSvModal(true);
  };

  const openEditService = (sv: TherapyService) => {
    setEditSv(sv);
    setSvForm({
      name: sv.name,
      specialtyLabel: sv.specialtyLabel,
      durationMinutes: sv.durationMinutes,
      priceInr: sv.priceInr,
      capacity: sv.capacity,
      description: sv.description,
      status: sv.status,
    });
    setSvModal(true);
  };

  const saveService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!svForm.name.trim()) return pushToast('error', 'Service name required');
    if (svForm.durationMinutes <= 0 || svForm.priceInr < 0 || svForm.capacity <= 0) {
      return pushToast('error', 'Invalid numeric values', 'Duration & capacity must be positive; price non-negative.');
    }
    if (editSv) {
      updateService(editSv.id, svForm);
      pushToast('success', 'Service updated', svForm.name);
    } else {
      addService(svForm);
      pushToast('success', 'Service created', svForm.name);
    }
    setSvModal(false);
  };

  return (
    <div>
      <PageHeader
        title="Therapist & Service Setup"
        subtitle="Configure demo clinician roster, weekly availability matrix and session service catalogue."
        actions={
          canEdit && (
            <>
              {tab === 'services' ? (
                <button type="button" className="btn-primary text-xs py-2" onClick={openAddService}>
                  <Plus className="h-3.5 w-3.5" /> Add Service
                </button>
              ) : (
                <button type="button" className="btn-primary text-xs py-2" onClick={openAddTherapist}>
                  <Plus className="h-3.5 w-3.5" /> Add Therapist
                </button>
              )}
            </>
          )
        }
      />

      <DemoBanner text="Configuration catalogue for scheduling administration only. No automated treatment recommendations or clinical matching." />

      {/* Tabs */}
      <div className="mb-4 inline-flex rounded-xl bg-white dark:bg-surface-darkCard p-1 border border-lilac-200/70 dark:border-slateBlue-800">
        {[
          { id: 'therapists', label: `Therapists (${therapists.length})`, icon: Users },
          { id: 'services', label: `Service Catalogue (${services.length})`, icon: Briefcase },
          { id: 'matrix', label: 'Availability Matrix', icon: Calendar },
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
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'therapists' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Ref</th>
                  <th className="table-th">Therapist (Demo)</th>
                  <th className="table-th">Specialty Label</th>
                  <th className="table-th">Availability</th>
                  <th className="table-th">Branch</th>
                  <th className="table-th">Daily Cap</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {therapists.map((t) => (
                  <tr key={t.id} className="hover:bg-lilac-50/40 dark:hover:bg-surface-darkSubtle/40">
                    <td className="table-td font-mono text-xs text-slateBlue-500">{t.refCode}</td>
                    <td className="table-td">
                      <div className="font-semibold text-slateBlue-900 dark:text-white">{t.name}</div>
                      <div className="text-[11px] text-slateBlue-400">{t.emailAlias}</div>
                    </td>
                    <td className="table-td text-xs">{t.specialtyLabel}</td>
                    <td className="table-td text-xs">{t.availabilitySummary}</td>
                    <td className="table-td text-xs">{t.branch}</td>
                    <td className="table-td text-xs font-mono">{t.maxDailySessions} / day</td>
                    <td className="table-td"><StatusBadge status={t.status} /></td>
                    <td className="table-td text-right">
                      {canEdit && (
                        <div className="inline-flex items-center gap-1">
                          <button type="button" className="btn-ghost p-1.5" onClick={() => openEditTherapist(t)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            className="btn-ghost p-1.5"
                            onClick={() => archiveTherapist(t.id, t.status === 'Archived')}
                          >
                            {t.status === 'Archived' ? <RotateCcw className="h-3.5 w-3.5 text-emerald-600" /> : <Archive className="h-3.5 w-3.5 text-rose-500" />}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'services' && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((sv) => (
            <div key={sv.id} className="card p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] text-slateBlue-400">{sv.refCode}</span>
                    <h3 className="text-sm font-semibold text-slateBlue-900 dark:text-white">{sv.name}</h3>
                  </div>
                  <StatusBadge status={sv.status} />
                </div>
                <p className="mt-1.5 text-xs text-slateBlue-500 leading-relaxed">{sv.description}</p>
              </div>
              <div className="pt-3 border-t border-lilac-100 dark:border-slateBlue-800 flex items-center justify-between text-xs">
                <div className="flex gap-3">
                  <span><strong>{sv.durationMinutes}</strong> min</span>
                  <span>Cap: <strong>{sv.capacity}</strong></span>
                  <span className="font-semibold text-lilac-700 dark:text-lilac-300">{formatCurrency(sv.priceInr, settings.currency)}</span>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button type="button" className="btn-ghost p-1.5" onClick={() => openEditService(sv)}>
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" className="btn-ghost p-1.5" onClick={() => archiveService(sv.id, sv.status === 'Archived')}>
                      {sv.status === 'Archived' ? <RotateCcw className="h-3.5 w-3.5 text-emerald-600" /> : <Archive className="h-3.5 w-3.5 text-rose-500" />}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'matrix' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse">
              <thead>
                <tr>
                  <th className="table-th">Therapist</th>
                  {DAYS.map((day) => (
                    <th key={day} className="table-th text-center">{day}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-lilac-100 dark:divide-slateBlue-800">
                {therapists.filter((t) => t.status !== 'Archived').map((t) => (
                  <tr key={t.id}>
                    <td className="table-td">
                      <div className="font-semibold text-xs">{t.name}</div>
                      <div className="text-[10px] text-slateBlue-500">{t.specialtyLabel}</div>
                    </td>
                    {DAYS.map((day) => {
                      const slot = t.weeklySlots.find((s) => s.day === day);
                      return (
                        <td key={day} className="table-td text-center">
                          {slot ? (
                            <div className="inline-block rounded-lg bg-lilac-50 dark:bg-lilac-950/50 border border-lilac-200 dark:border-lilac-800 px-2 py-1 text-[11px]">
                              <div className="font-mono font-semibold text-lilac-800 dark:text-lilac-200">{slot.start}–{slot.end}</div>
                              <div className="text-[10px] text-slateBlue-500">Cap {slot.capacity}</div>
                            </div>
                          ) : (
                            <span className="text-xs text-slateBlue-300">—</span>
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

      {/* Therapist Modal */}
      <Modal
        open={thModal}
        onClose={() => setThModal(false)}
        title={editTh ? `Edit ${editTh.refCode}` : 'Add Therapist (Demo)'}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setThModal(false)}>Cancel</button>
            <button type="submit" form="th-form" className="btn-primary">Save</button>
          </>
        }
      >
        <form id="th-form" onSubmit={saveTherapist} className="grid gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Full Name (Demo) *</label>
            <input type="text" className="input" required value={thForm.name} onChange={(e) => setThForm({ ...thForm, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Specialty Label</label>
            <select className="input" value={thForm.specialtyLabel} onChange={(e) => setThForm({ ...thForm, specialtyLabel: e.target.value })}>
              {settings.dictionaries.specialtyLabels.map((sp) => <option key={sp} value={sp}>{sp}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Max Daily Sessions</label>
            <input type="number" min={1} max={16} className="input" value={thForm.maxDailySessions} onChange={(e) => setThForm({ ...thForm, maxDailySessions: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Branch</label>
            <select className="input" value={thForm.branch} onChange={(e) => setThForm({ ...thForm, branch: e.target.value })}>
              {settings.branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={thForm.status} onChange={(e) => setThForm({ ...thForm, status: e.target.value as TherapistStatus })}>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Availability Summary</label>
            <input type="text" className="input" value={thForm.availabilitySummary} onChange={(e) => setThForm({ ...thForm, availabilitySummary: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Demo Email Alias</label>
            <input type="email" className="input" value={thForm.emailAlias} onChange={(e) => setThForm({ ...thForm, emailAlias: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Service Modal */}
      <Modal
        open={svModal}
        onClose={() => setSvModal(false)}
        title={editSv ? `Edit ${editSv.refCode}` : 'Add Service to Catalogue'}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setSvModal(false)}>Cancel</button>
            <button type="submit" form="sv-form" className="btn-primary">Save</button>
          </>
        }
      >
        <form id="sv-form" onSubmit={saveService} className="grid gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Service Name *</label>
            <input type="text" className="input" required value={svForm.name} onChange={(e) => setSvForm({ ...svForm, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Specialty Label</label>
            <select className="input" value={svForm.specialtyLabel} onChange={(e) => setSvForm({ ...svForm, specialtyLabel: e.target.value })}>
              {settings.dictionaries.specialtyLabels.map((sp) => <option key={sp} value={sp}>{sp}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Duration (minutes)</label>
            <input type="number" min={10} max={180} className="input" value={svForm.durationMinutes} onChange={(e) => setSvForm({ ...svForm, durationMinutes: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Price ({settings.currency})</label>
            <input type="number" min={0} className="input" value={svForm.priceInr} onChange={(e) => setSvForm({ ...svForm, priceInr: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Capacity</label>
            <input type="number" min={1} max={10} className="input" value={svForm.capacity} onChange={(e) => setSvForm({ ...svForm, capacity: Number(e.target.value) })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Description</label>
            <textarea className="input min-h-[70px]" value={svForm.description} onChange={(e) => setSvForm({ ...svForm, description: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
