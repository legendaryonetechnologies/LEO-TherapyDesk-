import React, { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  ClipboardCheck,
  CalendarClock,
  TrendingUp,
  ReceiptIndianRupee,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { can, getRoleMeta, ROLES } from '@/lib/permissions';
import { cn, formatDateSafe, getPackageRemaining, todayIso } from '@/lib/utils';
import { BrandLogo, StatusBadge, ToastContainer } from './ui/Primitives';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Parameters<typeof can>[1];
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { to: '/sessions', label: 'Session Calendar', icon: CalendarClock, permission: 'view_sessions', group: 'Practice Operations' },
  { to: '/clients', label: 'Client Registry', icon: Users, permission: 'view_clients', group: 'Practice Operations' },
  { to: '/assessments', label: 'Assessments', icon: ClipboardCheck, permission: 'view_assessments', group: 'Records & Progress' },
  { to: '/progress', label: 'Progress Records', icon: TrendingUp, permission: 'view_progress', group: 'Records & Progress' },
  { to: '/billing', label: 'Plans & Billing', icon: ReceiptIndianRupee, permission: 'view_billing', group: 'Finance & Setup' },
  { to: '/setup', label: 'Therapists & Services', icon: Stethoscope, permission: 'view_setup', group: 'Finance & Setup' },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, permission: 'view_reports', group: 'Insights' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'Insights' },
];

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    activeRole,
    setRole,
    theme,
    toggleTheme,
    clients,
    therapists,
    services,
    assessments,
    sessions,
    progressRecords,
    packages,
    invoices,
    settings,
  } = useAppStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const roleMeta = getRoleMeta(activeRole);

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => !item.permission || can(activeRole, item.permission)),
    [activeRole]
  );

  const groupedNav = useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const item of visibleNav) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, [visibleNav]);

  // Global search across all domain entities
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: { type: string; label: string; sub: string; to: string }[] = [];

    for (const c of clients) {
      if (
        c.clientAlias.toLowerCase().includes(q) ||
        c.guardianAlias.toLowerCase().includes(q) ||
        c.refCode.toLowerCase().includes(q)
      ) {
        results.push({ type: 'Client', label: `${c.clientAlias} (${c.refCode})`, sub: `${c.guardianAlias} · ${c.consentStatus}`, to: `/clients/${c.id}` });
      }
    }
    for (const t of therapists) {
      if (t.name.toLowerCase().includes(q) || t.specialtyLabel.toLowerCase().includes(q) || t.refCode.toLowerCase().includes(q)) {
        results.push({ type: 'Therapist', label: t.name, sub: `${t.specialtyLabel} · ${t.refCode}`, to: '/setup' });
      }
    }
    for (const sv of services) {
      if (sv.name.toLowerCase().includes(q) || sv.refCode.toLowerCase().includes(q)) {
        results.push({ type: 'Service', label: sv.name, sub: `${sv.durationMinutes} min · ₹${sv.priceInr}`, to: '/setup' });
      }
    }
    for (const s of sessions) {
      const cl = clients.find((c) => c.id === s.clientId);
      if (s.refCode.toLowerCase().includes(q) || (cl?.clientAlias.toLowerCase().includes(q) ?? false)) {
        results.push({ type: 'Session', label: `${s.refCode} · ${cl?.clientAlias ?? ''}`, sub: `${formatDateSafe(s.date)} ${s.startTime} · ${s.stage}`, to: `/sessions/${s.id}` });
      }
    }
    for (const a of assessments) {
      if (a.refCode.toLowerCase().includes(q) || a.assessmentLabel.toLowerCase().includes(q)) {
        results.push({ type: 'Assessment', label: `${a.refCode} · ${a.assessmentLabel}`, sub: a.reviewStatus, to: `/assessments/${a.id}` });
      }
    }
    for (const p of progressRecords) {
      if (p.refCode.toLowerCase().includes(q) || p.goalLabel.toLowerCase().includes(q)) {
        results.push({ type: 'Progress', label: `${p.refCode} · ${p.goalLabel}`, sub: `${p.recordedMeasure} ${p.unit}`, to: `/progress/${p.id}` });
      }
    }
    for (const pk of packages) {
      if (pk.refCode.toLowerCase().includes(q) || pk.packageName.toLowerCase().includes(q)) {
        results.push({ type: 'Package', label: `${pk.refCode} · ${pk.packageName}`, sub: `${getPackageRemaining(pk)} remaining`, to: `/billing` });
      }
    }
    for (const inv of invoices) {
      if (inv.refCode.toLowerCase().includes(q)) {
        results.push({ type: 'Invoice', label: `${inv.refCode}`, sub: `₹${inv.totalInr} · ${inv.status}`, to: `/billing/${inv.id}` });
      }
    }
    return results.slice(0, 12);
  }, [searchQuery, clients, therapists, services, sessions, assessments, progressRecords, packages, invoices]);

  // Derived operational notifications
  const notifications = useMemo(() => {
    const today = todayIso();
    const list: { id: string; title: string; detail: string; to: string; tone: string }[] = [];

    const pendingAssessments = assessments.filter((a) => !a.archived && (a.reviewStatus === 'Submitted' || a.reviewStatus === 'Revision Needed'));
    if (pendingAssessments.length > 0 && settings.notifications.pendingAssessmentAlerts) {
      list.push({
        id: 'n_as',
        title: `${pendingAssessments.length} assessment(s) awaiting review`,
        detail: pendingAssessments.map((a) => a.refCode).slice(0, 3).join(', '),
        to: '/assessments',
        tone: 'text-lilac-600 dark:text-lilac-300',
      });
    }

    const lowPacks = packages.filter((p) => p.status === 'Active' && getPackageRemaining(p) <= settings.notifications.lowPackageBalanceThreshold);
    for (const p of lowPacks.slice(0, 3)) {
      const cl = clients.find((c) => c.id === p.clientId);
      list.push({
        id: `n_pk_${p.id}`,
        title: `Low balance: ${p.refCode} (${getPackageRemaining(p)} left)`,
        detail: `${cl?.clientAlias ?? 'Client'} — ${p.packageName}`,
        to: '/billing',
        tone: 'text-amber-600 dark:text-amber-400',
      });
    }

    const overdueReviews = progressRecords.filter((pr) => !pr.archived && pr.nextReviewDate < today && pr.reviewStatus !== 'Reviewed');
    if (overdueReviews.length > 0 && settings.notifications.overdueReviewAlerts) {
      list.push({
        id: 'n_pr',
        title: `${overdueReviews.length} overdue progress review date(s)`,
        detail: overdueReviews.map((r) => r.refCode).join(', '),
        to: '/progress',
        tone: 'text-rose-600 dark:text-rose-400',
      });
    }

    const todaySessions = sessions.filter((s) => !s.archived && s.date === today && ['Scheduled', 'Confirmed', 'In Progress'].includes(s.stage));
    if (todaySessions.length > 0 && settings.notifications.upcomingSessionAlerts) {
      list.push({
        id: 'n_ss',
        title: `${todaySessions.length} active session(s) today`,
        detail: `Next at ${todaySessions.sort((a, b) => a.startTime.localeCompare(b.startTime))[0]?.startTime}`,
        to: '/sessions',
        tone: 'text-slateBlue-600 dark:text-slateBlue-300',
      });
    }

    return list;
  }, [assessments, packages, progressRecords, sessions, clients, settings.notifications]);

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    if (parts.length === 0) return [{ label: 'Dashboard', to: '/' }];
    const labels: Record<string, string> = {
      clients: 'Client Registry',
      setup: 'Therapists & Services',
      assessments: 'Assessments',
      sessions: 'Session Calendar',
      progress: 'Progress Records',
      billing: 'Plans & Billing',
      reports: 'Reports & Analytics',
      settings: 'Settings',
    };
    return [
      { label: 'Dashboard', to: '/' },
      ...parts.map((part, i) => ({
        label: labels[part] ?? (i > 0 ? 'Record Detail' : part),
        to: '/' + parts.slice(0, i + 1).join('/'),
      })),
    ];
  }, [location.pathname]);

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white dark:bg-surface-darkCard border-r border-lilac-200/70 dark:border-slateBlue-800/80">
      <div className={cn('flex h-16 items-center justify-between border-b border-lilac-200/60 dark:border-slateBlue-800 px-3.5')}>
        <Link to="/" className="min-w-0" onClick={() => setMobileOpen(false)}>
          <BrandLogo compact={collapsed && !isMobile} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slateBlue-500 hover:bg-lilac-50"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex rounded-lg p-1.5 text-slateBlue-400 hover:bg-lilac-50 hover:text-lilac-700 dark:hover:bg-surface-darkSubtle"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {groupedNav.map(([group, items]) => (
          <div key={group}>
            {(!collapsed || isMobile) && (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slateBlue-400 dark:text-slateBlue-500">
                {group}
              </div>
            )}
            <div className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all',
                        collapsed && !isMobile && 'justify-center px-2',
                        isActive
                          ? 'bg-lilac-100/90 text-lilac-800 shadow-sm ring-1 ring-lilac-200/80 dark:bg-lilac-900/40 dark:text-lilac-100 dark:ring-lilac-800'
                          : 'text-slateBlue-600 hover:bg-slateBlue-50 hover:text-slateBlue-900 dark:text-slateBlue-300 dark:hover:bg-surface-darkSubtle dark:hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {(!collapsed || isMobile) && (
        <div className="border-t border-lilac-200/60 dark:border-slateBlue-800 p-3">
          <div className="rounded-lg bg-gradient-to-br from-lilac-50 to-slateBlue-50 p-2.5 dark:from-lilac-950/50 dark:to-slateBlue-900/40 border border-lilac-200/60 dark:border-slateBlue-800">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-lilac-800 dark:text-lilac-200">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Administrative DEMO</span>
            </div>
            <p className="mt-0.5 text-[10px] leading-snug text-slateBlue-600 dark:text-slateBlue-300">
              Synthetic data only · Local browser storage · Not a clinical system.
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className={cn('min-h-screen flex', theme === 'dark' && 'dark')}>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 sticky top-0 h-screen no-print',
          collapsed ? 'w-[68px]' : 'w-64'
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-slateBlue-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">{sidebarContent(true)}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-surface-subtle dark:bg-surface-dark">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-lilac-200/70 dark:border-slateBlue-800 bg-white/95 dark:bg-surface-darkCard/95 px-4 lg:px-6 backdrop-blur-sm no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slateBlue-600 hover:bg-lilac-50"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs (hidden on tiny screens) */}
            <nav aria-label="Breadcrumb" className="hidden xl:flex items-center gap-1.5 text-xs text-slateBlue-500 whitespace-nowrap">
              {breadcrumbs.map((b, i) => (
                <React.Fragment key={b.to + i}>
                  {i > 0 && <span className="text-slateBlue-300">/</span>}
                  <Link
                    to={b.to}
                    className={cn(
                      'hover:text-lilac-600 transition-colors',
                      i === breadcrumbs.length - 1 && 'font-semibold text-slateBlue-800 dark:text-slateBlue-100'
                    )}
                  >
                    {b.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>

            {/* Global Search */}
            <div className="relative flex-1 max-w-md xl:ml-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slateBlue-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search clients, sessions, refs, invoices..."
                className="w-full rounded-lg border border-slateBlue-200 bg-surface-subtle pl-9 pr-3 py-1.5 text-sm text-slateBlue-900 placeholder:text-slateBlue-400 focus:border-lilac-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lilac-500/20 dark:border-slateBlue-700 dark:bg-surface-darkSubtle dark:text-white"
              />
              {searchFocused && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-lilac-200 bg-white shadow-soft dark:border-slateBlue-700 dark:bg-surface-darkCard z-50">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-5 text-center text-xs text-slateBlue-500">
                      No matching records found for “{searchQuery}”.
                    </div>
                  ) : (
                    searchResults.map((r, i) => (
                      <button
                        key={i}
                        type="button"
                        onMouseDown={() => {
                          navigate(r.to);
                          setSearchQuery('');
                          setSearchFocused(false);
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-lilac-50/70 dark:hover:bg-surface-darkSubtle border-b last:border-b-0 border-lilac-100 dark:border-slateBlue-800"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slateBlue-900 dark:text-white">{r.label}</div>
                          <div className="truncate text-[11px] text-slateBlue-500">{r.sub}</div>
                        </div>
                        <span className="shrink-0 rounded bg-slateBlue-100 px-1.5 py-0.5 text-[10px] font-medium text-slateBlue-700 dark:bg-slateBlue-800 dark:text-slateBlue-200">
                          {r.type}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slateBlue-600 hover:bg-lilac-50 dark:text-slateBlue-300 dark:hover:bg-surface-darkSubtle"
              aria-label="Toggle light/dark theme"
              title="Toggle appearance"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setRoleMenuOpen(false);
                }}
                className="relative rounded-lg p-2 text-slateBlue-600 hover:bg-lilac-50 dark:text-slateBlue-300 dark:hover:bg-surface-darkSubtle"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-lilac-600 ring-2 ring-white dark:ring-surface-darkCard" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-lilac-200 bg-white p-3 shadow-soft dark:border-slateBlue-700 dark:bg-surface-darkCard z-50">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slateBlue-900 dark:text-white">Work Queue & Alerts</span>
                    <StatusBadge status="Active" className="text-[10px]" />
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slateBlue-500">All clear — no pending alerts.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-64 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            navigate(n.to);
                            setNotifOpen(false);
                          }}
                          className="w-full rounded-lg border border-lilac-100 dark:border-slateBlue-800 p-2.5 text-left hover:bg-lilac-50/70 dark:hover:bg-surface-darkSubtle"
                        >
                          <div className={cn('text-xs font-semibold', n.tone)}>{n.title}</div>
                          <div className="mt-0.5 text-[11px] text-slateBlue-500 truncate">{n.detail}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Demo Role Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-lilac-200/80 bg-lilac-50/60 px-2.5 py-1.5 text-left hover:bg-lilac-100/70 dark:border-slateBlue-700 dark:bg-surface-darkSubtle"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-lilac-600 text-xs font-bold text-white">
                  {roleMeta.label.charAt(0)}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-semibold text-slateBlue-900 dark:text-white">{roleMeta.label}</div>
                  <div className="text-[10px] text-slateBlue-500">Demo Role Switcher</div>
                </div>
              </button>
              {roleMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-lilac-200 bg-white p-2 shadow-soft dark:border-slateBlue-700 dark:bg-surface-darkCard z-50">
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slateBlue-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-lilac-600" />
                    Simulated Frontend Permissions
                  </div>
                  <div className="space-y-1 mt-1">
                    {ROLES.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setRole(r.id);
                          setRoleMenuOpen(false);
                        }}
                        className={cn(
                          'w-full rounded-lg p-2 text-left transition-colors',
                          activeRole === r.id
                            ? 'bg-lilac-100/80 ring-1 ring-lilac-300 dark:bg-lilac-900/40 dark:ring-lilac-700'
                            : 'hover:bg-slateBlue-50 dark:hover:bg-surface-darkSubtle'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slateBlue-900 dark:text-white">{r.label}</span>
                          {activeRole === r.id && <span className="text-[10px] font-bold text-lilac-700 dark:text-lilac-300">Active</span>}
                        </div>
                        <p className="mt-0.5 text-[10px] text-slateBlue-500 leading-snug">{r.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>

        {/* Subtle Footer */}
        <footer className="border-t border-lilac-200/60 dark:border-slateBlue-800 bg-white/70 dark:bg-surface-darkCard/60 px-6 py-3 text-[11px] text-slateBlue-500 flex flex-col sm:flex-row items-center justify-between gap-2 no-print">
          <span>
            <strong className="text-slateBlue-700 dark:text-slateBlue-300">LEO TherapyDesk</strong> — Synthetic Administrative Demo · Data stays in your browser
          </span>
          <span>
            Powered by{' '}
            <a href="https://www.legendaryone.in" target="_blank" rel="noreferrer" className="font-semibold text-lilac-700 hover:underline dark:text-lilac-300">
              Legendary One
            </a>{' '}
            · Where Innovation Meets Excellence
          </span>
        </footer>
      </div>

      <ToastContainer />
    </div>
  );
}
