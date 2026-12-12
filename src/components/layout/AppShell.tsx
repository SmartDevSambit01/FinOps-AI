import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  FileBarChart2,
  GitCompareArrows,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  SearchCheck,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useFinOps } from '../../store/finopsStore';
import { NavPage, PeriodFilter } from '../../types/finops';
import { cn } from '../../utils/format';
import { BrandMark } from '../ui/BrandMark';

const NAV_ITEMS: { id: NavPage; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'reconciliation', label: 'Reconciliation', icon: GitCompareArrows },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'exceptions', label: 'Exceptions', icon: AlertTriangle },
  { id: 'investigations', label: 'Investigations', icon: SearchCheck },
  { id: 'approvals', label: 'Approvals', icon: ShieldCheck },
  { id: 'agent-activity', label: 'Agent activity', icon: Activity },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'audit-log', label: 'Audit log', icon: ScrollText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_META: Record<NavPage, { title: string; description: string }> = {
  'overview': { title: 'Overview', description: 'See what matched across your bank feeds, supplier invoices and purchase orders, and what still needs attention.' },
  'reconciliation': { title: 'Reconciliation', description: 'Compare HDFC and ICICI statements with tax invoices and purchase orders.' },
  'transactions': { title: 'Transactions', description: 'Every bank payment, GST invoice and purchase order in one list.' },
  'exceptions': { title: 'Exceptions', description: "Records that don't match, such as TDS differences, duplicate invoices and short deliveries." },
  'investigations': { title: 'Investigations', description: 'The likely cause of each exception, the evidence for it and what the agents did.' },
  'approvals': { title: 'Approvals', description: 'Review and sign off ledger adjustments, debit notes, payment blocks and allocations.' },
  'agent-activity': { title: 'Agent activity', description: 'What each of the six agents did, including retries, handoffs and fallbacks.' },
  'reports': { title: 'Reports', description: 'Match totals, resolved exceptions and approval outcomes for the selected period.' },
  'audit-log': { title: 'Audit log', description: 'A tamper-evident record of approvals, agent actions, status changes and policy edits.' },
  'settings': { title: 'Settings', description: 'Set matching tolerances, TDS rules, approval limits and system connections.' },
};

const PERIOD_OPTIONS: { value: PeriodFilter; label: string }[] = [
  { value: '2026-12', label: 'Dec 2026 (current)' },
  { value: '2026-11', label: 'Nov 2026' },
  { value: 'Q3-FY27', label: 'Q3 FY 2026-27' },
  { value: 'all', label: 'All periods' },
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
    toast,
    dismissToast,
  } = useFinOps();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar') === 'collapsed');

  const toggleSidebar = () => {
    localStorage.setItem('sidebar', collapsed ? 'open' : 'collapsed');
    setCollapsed(!collapsed);
  };

  const openExceptionsCount = exceptions.filter(
    (e) => e.status === 'open' || e.status === 'investigating' || e.status === 'pending_approval'
  ).length;
  const pendingApprovalsCount = approvals.filter((a) => a.status === 'PENDING').length;

  const meta = PAGE_META[activePage];

  const go = (page: NavPage) => {
    navigate(page);
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  };

  const navLinks = (compact: boolean) =>
    NAV_ITEMS.map(({ id, label, icon: Icon }) => {
      const isActive = activePage === id;
      const badge =
        id === 'exceptions' ? openExceptionsCount : id === 'approvals' ? pendingApprovalsCount : 0;
      return (
        <button
          key={id}
          type="button"
          onClick={() => go(id)}
          aria-current={isActive ? 'page' : undefined}
          aria-label={compact ? (badge ? `${label}, ${badge} open` : label) : undefined}
          title={compact ? label : undefined}
          className={cn(
            'relative flex h-10 shrink-0 items-center gap-3 rounded text-sm transition-colors',
            compact ? 'justify-center' : 'px-3',
            isActive ? 'bg-stone text-ink' : 'text-muted hover:bg-stone/50 hover:text-ink'
          )}
        >
          <Icon className="h-[18px] w-[18px] shrink-0" />
          {!compact && <span className="truncate">{label}</span>}
          {badge > 0 &&
            (compact ? (
              <span aria-hidden className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-coral" />
            ) : (
              <span className="ml-auto font-mono text-xs tabular-nums">{badge}</span>
            ))}
        </button>
      );
    });

  return (
    <div className="min-h-screen">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-hairline bg-white transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[72px]' : 'w-60'
        )}
      >
        <a
          href="#"
          aria-label="FinOps AI home"
          className={cn(
            'flex h-16 shrink-0 items-center gap-2.5 font-display text-xl font-semibold tracking-tight',
            collapsed ? 'justify-center' : 'px-6'
          )}
        >
          <BrandMark className="h-7 w-7 shrink-0" />
          {!collapsed && <span>FinOps AI</span>}
        </a>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-2">
          {navLinks(collapsed)}
        </nav>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'flex h-14 shrink-0 items-center gap-3 border-t border-line text-sm text-muted hover:text-ink',
            collapsed ? 'justify-center' : 'px-6'
          )}
        >
          {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          {!collapsed && 'Collapse'}
        </button>
      </aside>

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[72px]' : 'lg:pl-60')}>
      <header className="sticky top-0 z-20 border-b border-hairline bg-white">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-2 px-4 sm:px-8">
          <a href="#" className="flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight lg:invisible">
            <BrandMark className="h-7 w-7 shrink-0" />
            <span>FinOps AI</span>
          </a>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden text-xs text-muted md:inline">
              Bank and ERP feeds: {settings.bankFeedStatus}
            </span>
            <select
              aria-label="Select accounting period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
              className="h-9 rounded-xs border border-hairline bg-white px-2 text-sm"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                aria-expanded={accountMenuOpen}
                aria-label={`Account: ${currentUser.name}`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs text-white"
              >
                {currentUser.avatarInitials}
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-12 z-30 w-72 rounded border border-hairline bg-white p-4 text-sm">
                  <div className="font-medium">{currentUser.name}</div>
                  <div className="text-muted">{currentUser.email}</div>
                  <div className="text-muted">
                    {currentUser.title} · {currentUser.canApprove ? 'Approver' : 'Requester'}
                  </div>
                  <div className="mt-3 border-t border-line pt-3">
                    <div>{settings.orgName}</div>
                    <div className="font-mono text-xs text-muted">GSTIN {settings.gstin}</div>
                  </div>
                  <div className="mt-3 border-t border-line pt-3">
                    <div className="pb-1 text-xs text-muted">Switch demo user</div>
                    {availableUsers.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          switchUser(u.id);
                          setAccountMenuOpen(false);
                        }}
                        className={cn(
                          'flex w-full justify-between gap-2 rounded-xs px-2 py-1.5 text-left hover:bg-stone/60',
                          u.id === currentUser.id && 'bg-stone'
                        )}
                      >
                        <span className="truncate">{u.name}</span>
                        <span className="shrink-0 text-xs text-muted">{u.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-expanded={mobileMenuOpen}
              aria-label="Navigation menu"
              className="flex h-9 w-9 items-center justify-center lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav aria-label="Main" className="flex max-h-[70vh] flex-col gap-1 overflow-y-auto border-t border-line px-4 py-2 lg:hidden">
            {navLinks(false)}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-24 sm:px-8">
        <div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between sm:py-8">
          <div className="min-w-0">
            <h1 className="text-3xl leading-none tracking-tight sm:text-4xl">{meta.title}</h1>
            <p className="mt-2 text-base text-muted">{meta.description}</p>
          </div>
          <div className="shrink-0">
            {activePage === 'overview' || activePage === 'reconciliation' ? (
              <button
                type="button"
                disabled={isReconciling}
                onClick={startReconciliation}
                className="rounded-full bg-primary px-6 py-3 text-sm text-white transition-colors hover:bg-black disabled:opacity-40"
              >
                {isReconciling ? 'Reconciling…' : 'Start reconciliation'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => go('reconciliation')}
                className="text-sm underline underline-offset-4"
              >
                Open reconciliation
              </button>
            )}
          </div>
        </div>

        {isReconciling && (
          <div role="status" className="mb-10">
            <div className="mb-2 flex justify-between text-sm">
              <span>{reconcileStage}</span>
              <span className="font-mono tabular-nums">{reconcileProgress}%</span>
            </div>
            <div className="h-1 w-full bg-line">
              <div className="h-full bg-primary transition-all duration-300" style={{ width: `${reconcileProgress}%` }} />
            </div>
          </div>
        )}

        {loadError && (
          <div role="alert" className="mb-8 flex items-center justify-between gap-3 border-y border-bad py-3 text-sm text-bad">
            <span>{loadError}</span>
            <button type="button" onClick={() => reloadData()} className="shrink-0 underline underline-offset-4">
              Try again
            </button>
          </div>
        )}
        {isLoading && exceptions.length === 0 ? (
          <div className="border-t border-ink py-8 text-sm text-muted">
            Loading your records…
          </div>
        ) : (
          children
        )}
      </main>
      </div>

      {toast && (
        <div role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded bg-primary p-4 text-sm text-white">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                toast.tone === 'success' ? 'bg-emerald-400' : toast.tone === 'warning' ? 'bg-amber-400' : 'bg-coral'
              )}
            />
            <div>
              <div>{toast.title}</div>
              {toast.detail && <div className="mt-0.5 text-xs text-hairline">{toast.detail}</div>}
            </div>
            <button type="button" onClick={dismissToast} aria-label="Dismiss notification" className="p-0.5">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
