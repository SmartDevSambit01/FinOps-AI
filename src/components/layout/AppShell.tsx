import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  ChevronDown,
  ChevronRight,
  FileBarChart2,
  GitCompareArrows,
  LayoutDashboard,
  Menu,
  Play,
  ScrollText,
  SearchCheck,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useFinOps } from '../../store/finopsStore';
import { NavPage, PeriodFilter } from '../../types/finops';
import { cn } from '../../utils/format';

interface NavItem {
  id: NavPage;
  label: string;
  icon: React.FC<{ className?: string }>;
  section: 'core' | 'governance';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, section: 'core' },
  { id: 'reconciliation', label: 'Reconciliation', icon: GitCompareArrows, section: 'core' },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight, section: 'core' },
  { id: 'exceptions', label: 'Exceptions', icon: AlertTriangle, section: 'core' },
  { id: 'investigations', label: 'Investigations', icon: SearchCheck, section: 'core' },
  { id: 'approvals', label: 'Approvals', icon: ShieldCheck, section: 'core' },
  { id: 'agent-activity', label: 'Agent Activity', icon: Activity, section: 'governance' },
  { id: 'reports', label: 'Reports', icon: FileBarChart2, section: 'governance' },
  { id: 'audit-log', label: 'Audit Log', icon: ScrollText, section: 'governance' },
  { id: 'settings', label: 'Settings', icon: Settings, section: 'governance' },
];

const PAGE_META: Record<
  NavPage,
  { title: string; description: string; breadcrumb: string }
> = {
  overview: {
    title: 'Financial Operations Overview',
    description:
      'From disconnected financial records to verified reconciliation across bank feeds, supplier invoices, and purchase orders.',
    breadcrumb: 'Overview',
  },
  reconciliation: {
    title: 'Reconciliation Workspace',
    description:
      'Three-way deterministic and exception matching across HDFC/ICICI statements, supplier tax invoices, and purchase orders.',
    breadcrumb: 'Reconciliation',
  },
  transactions: {
    title: 'Financial Records Ledger',
    description:
      'Unified register of bank UTR settlements, GST tax invoices, and procurement purchase orders with GRN linkage.',
    breadcrumb: 'Transactions',
  },
  exceptions: {
    title: 'Financial Exceptions Queue',
    description:
      'Prioritised queue of TDS mismatches, duplicate invoices, short-supply variances, and batch settlement anomalies.',
    breadcrumb: 'Exceptions',
  },
  investigations: {
    title: 'Investigation Centre',
    description:
      'Evidence-backed root-cause diagnostics, confidence scoring, and multi-agent chronological investigation trails.',
    breadcrumb: 'Investigations',
  },
  approvals: {
    title: 'Approval Centre',
    description:
      'Human-in-the-loop sign-off queue for sensitive ledger adjustments, debit notes, payment blocks, and allocations.',
    breadcrumb: 'Approvals',
  },
  'agent-activity': {
    title: 'Agent Activity & Telemetry',
    description:
      'Execution timeline, tool invocations, retries, handoffs, and error fallbacks across all six specialised FinOps agents.',
    breadcrumb: 'Agent Activity',
  },
  reports: {
    title: 'Reconciliation & Verification Reports',
    description:
      'Period-wise financial close metrics, exception resolution rates, approval outcomes, and ledger verification summaries.',
    breadcrumb: 'Reports',
  },
  'audit-log': {
    title: 'Immutable Audit Log',
    description:
      'Tamper-evident chronological record of human approvals, agent actions, state transitions, and policy modifications.',
    breadcrumb: 'Audit Log',
  },
  settings: {
    title: 'Organisation & Pipeline Settings',
    description:
      'Configure matching tolerances, TDS rules, approval thresholds, ERP connectors, and TrueForge runtime endpoints.',
    breadcrumb: 'Settings',
  },
};

const PERIOD_OPTIONS: { value: PeriodFilter; label: string }[] = [
  { value: '2026-12', label: 'Dec 2026 (Current)' },
  { value: '2026-11', label: 'Nov 2026' },
  { value: 'Q3-FY27', label: 'Q3 FY 2026–27' },
  { value: 'all', label: 'All Periods' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activePage,
    navigate,
    period,
    setPeriod,
    exceptions,
    approvals,
    settings,
    availableUsers,
    currentUser,
    switchUser,
    isLoading,
    loadError,
    reloadData,
    isReconciling,
    reconcileStage,
    reconcileProgress,
    startReconciliation,
    selectedExceptionId,
    toast,
    dismissToast,
  } = useFinOps();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const openExceptionsCount = exceptions.filter(
    (e) => e.status === 'open' || e.status === 'investigating' || e.status === 'pending_approval'
  ).length;
  const pendingApprovalsCount = approvals.filter((a) => a.status === 'PENDING').length;

  const meta = PAGE_META[activePage];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      {/* Brand Lockup */}
      <div className="flex h-14 items-center justify-between border-b border-slate-800 px-4">
        <button
          type="button"
          onClick={() => {
            navigate('overview');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded border border-blue-500/40 bg-blue-600/20">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 text-blue-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 7h10" />
              <path d="M4 12h16" />
              <path d="M4 17h7" />
              <path d="m16 15 2 2 4-4" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-white">FinOps AI</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-300 border border-slate-700">
                SME
              </span>
            </div>
            <div className="text-[10px] text-slate-400 leading-tight">Verified Reconciliation</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        <div>
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Operations
          </div>
          <div className="space-y-0.5">
            {NAV_ITEMS.filter((n) => n.section === 'core').map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              const badge =
                item.id === 'exceptions'
                  ? openExceptionsCount
                  : item.id === 'approvals'
                  ? pendingApprovalsCount
                  : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigate(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded px-2.5 py-2 text-[13px] font-medium transition-colors',
                    isActive
                      ? 'bg-blue-600/15 text-white border-l-2 border-blue-500 pl-2'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive ? 'text-blue-400' : 'text-slate-400'
                      )}
                    />
                    <span>{item.label}</span>
                  </span>
                  {badge > 0 && (
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
                        item.id === 'approvals'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-slate-800 text-slate-300 border border-slate-700'
                      )}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Governance & Audit
          </div>
          <div className="space-y-0.5">
            {NAV_ITEMS.filter((n) => n.section === 'governance').map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigate(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-[13px] font-medium transition-colors',
                    isActive
                      ? 'bg-blue-600/15 text-white border-l-2 border-blue-500 pl-2'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-blue-400' : 'text-slate-400'
                    )}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Bottom Organisation & User Profile */}
      <div className="relative border-t border-slate-800 p-3">
        <div className="mb-2.5 flex items-start gap-2 rounded border border-slate-800 bg-slate-950/60 px-2.5 py-2">
          <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold text-slate-200">
              {settings.orgName}
            </div>
            <div className="font-mono text-[10px] text-slate-400">
              GSTIN {settings.gstin}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAccountMenuOpen((o) => !o)}
          className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left hover:bg-slate-800 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-blue-700 text-xs font-semibold text-white">
              {currentUser.avatarInitials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-white">{currentUser.name}</div>
              <div className="truncate text-[11px] text-slate-400">{currentUser.title}</div>
            </div>
          </div>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>

        {accountMenuOpen && (
          <div className="absolute bottom-16 left-2 z-30 w-72 rounded border border-slate-700 bg-slate-800 p-2 shadow-lg text-xs">
            <div className="border-b border-slate-700 px-2 py-1.5 text-[11px] text-slate-300">
              <div className="font-medium text-white">{currentUser.email}</div>
              <div className="text-slate-400">
                {currentUser.title} · {currentUser.canApprove ? 'Approver' : 'Requester'}
              </div>
            </div>
            <div className="mt-1.5 border-b border-slate-700 pb-1.5">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Switch Seeded Role
              </div>
              <div className="space-y-0.5">
                {availableUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      switchUser(u.id);
                      setAccountMenuOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[11px]',
                      u.id === currentUser.id
                        ? 'bg-blue-600/20 text-white font-medium'
                        : 'text-slate-300 hover:bg-slate-700'
                    )}
                  >
                    <span className="min-w-0 truncate">{u.name}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">{u.title}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  navigate('settings');
                }}
                className="flex w-full items-center justify-between rounded px-2 py-1.5 text-slate-200 hover:bg-slate-700"
              >
                <span>Organisation & Tolerance Rules</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  navigate('audit-log');
                }}
                className="flex w-full items-center justify-between rounded px-2 py-1.5 text-slate-200 hover:bg-slate-700"
              >
                <span>My Approval Audit Trail</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-3">
            {/* Breadcrumb & Utility Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 lg:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <span className="font-medium text-slate-700">FinOps AI</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <span>{meta.breadcrumb}</span>
                {activePage === 'investigations' && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    <span className="font-mono text-slate-800">{selectedExceptionId}</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <div className="hidden sm:flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  <span>Bank & ERP Feeds: {settings.bankFeedStatus}</span>
                </div>

                <select
                  aria-label="Select accounting period"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
                  className="h-7 rounded border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Page Title + Primary Contextual Action */}
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                  {meta.title}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">{meta.description}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activePage === 'overview' || activePage === 'reconciliation' ? (
                  <button
                    type="button"
                    disabled={isReconciling}
                    onClick={startReconciliation}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded px-3.5 py-2 text-xs font-semibold text-white transition-colors',
                      isReconciling
                        ? 'bg-blue-400 cursor-not-allowed'
                        : 'bg-blue-700 hover:bg-blue-800'
                    )}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{isReconciling ? 'Reconciling…' : 'Start Reconciliation'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('reconciliation')}
                    className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <GitCompareArrows className="h-3.5 w-3.5 text-slate-500" />
                    <span>Reconciliation Workspace</span>
                  </button>
                )}
              </div>
            </div>

            {/* Live Pipeline Progress Bar when Reconciliation is Running */}
            {isReconciling && (
              <div className="mt-3 rounded border border-blue-200 bg-blue-50/80 px-3 py-2">
                <div className="flex items-center justify-between text-xs text-blue-900 mb-1">
                  <span className="font-medium">{reconcileStage}</span>
                  <span className="font-mono font-semibold tabular-nums">{reconcileProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
                  <div
                    className="h-full bg-blue-700 transition-all duration-300"
                    style={{ width: `${reconcileProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Main View Area */}
        <main className="flex-1">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-5">
            {loadError && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                <div>
                  <span className="font-semibold">Backend Connection Error: </span>
                  <span>{loadError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => reloadData()}
                  className="rounded border border-red-300 bg-white px-2.5 py-1 font-semibold text-red-800 hover:bg-red-100 shrink-0"
                >
                  Retry Connection
                </button>
              </div>
            )}
            {isLoading && exceptions.length === 0 ? (
              <div className="rounded border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Loading financial operations workspace from database…
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>

      {/* Action Feedback Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded border border-slate-200 bg-white p-3.5 shadow-lg">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span
                className={cn(
                  'mt-1 h-2 w-2 shrink-0 rounded-full',
                  toast.tone === 'success'
                    ? 'bg-emerald-600'
                    : toast.tone === 'warning'
                    ? 'bg-amber-600'
                    : 'bg-blue-600'
                )}
              />
              <div>
                <div className="text-xs font-semibold text-slate-900">{toast.title}</div>
                {toast.detail && (
                  <div className="mt-0.5 text-[11px] text-slate-600 leading-relaxed">
                    {toast.detail}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={dismissToast}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
