import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ApiError,
  apiApproveRequest,
  apiRejectRequest,
  apiReverifyInvestigation,
  apiStartReconciliation,
  apiSubmitExceptionForApproval,
  apiUpdateSettings,
  fetchWorkspaceBootstrap,
} from '../api/finopsClient';
import { INITIAL_SETTINGS } from '../data/mockData';
import {
  AgentActivityEvent,
  ApprovalRequest,
  AuditLogEntry,
  BankTransaction,
  DemoUser,
  FinancialException,
  NavPage,
  OrgSettings,
  PeriodFilter,
  PurchaseOrder,
  ReconciliationRun,
  SupplierInvoice,
} from '../types/finops';

interface ToastNotification {
  id: string;
  title: string;
  detail?: string;
  tone: 'success' | 'info' | 'warning';
}

const FALLBACK_USER: DemoUser = {
  id: 'USR-FIN-MGR-01',
  name: 'Poumitra Kar',
  email: 'poumitra@aaravindustrial.in',
  role: 'FINANCE_MANAGER',
  title: 'Finance Manager',
  avatarInitials: 'PK',
  canApprove: true,
};

const SEEDED_USER_DISPLAY_ORDER = [
  'USR-CTRL-03',
  'USR-FIN-MGR-01',
  'USR-FIN-ANA-02',
  'USR-FIN-ANA-04',
];

interface FinOpsContextValue {
  activePage: NavPage;
  period: PeriodFilter;
  selectedExceptionId: string;
  bankTransactions: BankTransaction[];
  invoices: SupplierInvoice[];
  purchaseOrders: PurchaseOrder[];
  exceptions: FinancialException[];
  approvals: ApprovalRequest[];
  reconRuns: ReconciliationRun[];
  agentActivity: AgentActivityEvent[];
  auditLog: AuditLogEntry[];
  settings: OrgSettings;
  availableUsers: DemoUser[];
  currentUser: DemoUser;
  isLoading: boolean;
  loadError: string | null;
  isReconciling: boolean;
  reconcileStage: string;
  reconcileProgress: number;
  toast: ToastNotification | null;
  dismissToast: () => void;
  reloadData: () => Promise<void>;
  switchUser: (userId: string) => void;
  setPeriod: (period: PeriodFilter) => void;
  navigate: (page: NavPage, opts?: { exceptionId?: string }) => void;
  selectException: (id: string) => void;
  startReconciliation: () => Promise<void>;
  approveRequest: (approvalId: string, note: string) => Promise<void>;
  rejectRequest: (approvalId: string, reason: string) => Promise<void>;
  submitExceptionForApproval: (exceptionId: string) => Promise<void>;
  rerunInvestigation: (exceptionId: string) => Promise<void>;
  updateSettings: (next: Partial<OrgSettings>) => Promise<void>;
}

const FinOpsContext = createContext<FinOpsContextValue | null>(null);

export const FinOpsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [period, setPeriod] = useState<PeriodFilter>('2026-12');
  const [selectedExceptionId, setSelectedExceptionId] = useState<string>('EXC-2026-0418');

  const [bankTransactions, setBankTransactions] = useState<BankTransaction[]>([]);
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [exceptions, setExceptions] = useState<FinancialException[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [reconRuns, setReconRuns] = useState<ReconciliationRun[]>([]);
  const [agentActivity, setAgentActivity] = useState<AgentActivityEvent[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<OrgSettings>(INITIAL_SETTINGS);
  const [availableUsers, setAvailableUsers] = useState<DemoUser[]>([FALLBACK_USER]);
  const [currentUserId, setCurrentUserId] = useState<string>(FALLBACK_USER.id);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);
  const [reconcileStage, setReconcileStage] = useState('');
  const [reconcileProgress, setReconcileProgress] = useState(0);
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const showToast = useCallback(
    (title: string, detail?: string, tone: 'success' | 'info' | 'warning' = 'success') => {
      setToast({ id: String(Date.now()), title, detail, tone });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  const hydrateFromBackend = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const data = await fetchWorkspaceBootstrap();
      if (!mountedRef.current) return;
      setBankTransactions(data.bankTransactions);
      setInvoices(data.invoices);
      setPurchaseOrders(data.purchaseOrders);
      setExceptions(data.exceptions);
      setApprovals(data.approvals);
      setReconRuns(data.reconRuns);
      setAgentActivity(data.agentActivity);
      setAuditLog(data.auditLog);
      setSettings(data.settings);
      const humanUsers = data.users
        .filter((u) => u.role !== 'SYSTEM_AGENT')
        .sort((a, b) => {
          const ia = SEEDED_USER_DISPLAY_ORDER.indexOf(a.id);
          const ib = SEEDED_USER_DISPLAY_ORDER.indexOf(b.id);
          return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        });
      if (humanUsers.length > 0) {
        setAvailableUsers(humanUsers);
      }
      setLoadError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to reach FinOps AI backend API (http://127.0.0.1:4000).';
      setLoadError(msg);
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateFromBackend(true);
  }, [hydrateFromBackend]);

  const reloadData = useCallback(async () => {
    await hydrateFromBackend(true);
  }, [hydrateFromBackend]);

  const currentUser = useMemo(
    () => availableUsers.find((u) => u.id === currentUserId) ?? availableUsers[0] ?? FALLBACK_USER,
    [availableUsers, currentUserId]
  );

  const switchUser = useCallback(
    (userId: string) => {
      const next = availableUsers.find((u) => u.id === userId);
      if (next) {
        setCurrentUserId(next.id);
        showToast(
          `Switched active operator to ${next.name}`,
          `${next.title} (${next.canApprove ? 'Approver' : 'Requester / Read-Only'})`,
          'info'
        );
      }
    },
    [availableUsers, showToast]
  );

  const navigate = useCallback((page: NavPage, opts?: { exceptionId?: string }) => {
    setActivePage(page);
    if (opts?.exceptionId) {
      setSelectedExceptionId(opts.exceptionId);
    }
  }, []);

  const selectException = useCallback((id: string) => {
    setSelectedExceptionId(id);
  }, []);

  const handleApiFailure = useCallback(
    (title: string, err: unknown) => {
      const message = err instanceof Error ? err.message : 'Unexpected backend error.';
      showToast(title, message, 'warning');
    },
    [showToast]
  );

  const approveRequest = useCallback(
    async (approvalId: string, note: string) => {
      try {
        const { approval } = await apiApproveRequest(approvalId, currentUser.id, note);
        await hydrateFromBackend(false);
        showToast(
          `Approved & ${approval.status.toLowerCase()} ${approval.id}`,
          approval.executionOutcome || 'Execution and post-verification complete.',
          approval.status === 'VERIFIED' ? 'success' : 'warning'
        );
      } catch (err) {
        handleApiFailure(`Cannot approve ${approvalId}`, err);
      }
    },
    [currentUser.id, hydrateFromBackend, showToast, handleApiFailure]
  );

  const rejectRequest = useCallback(
    async (approvalId: string, reason: string) => {
      try {
        const { approval } = await apiRejectRequest(approvalId, currentUser.id, reason);
        await hydrateFromBackend(false);
        showToast(
          `Rejected ${approval.id}`,
          approval.rejectionReason || reason,
          'warning'
        );
      } catch (err) {
        handleApiFailure(`Cannot reject ${approvalId}`, err);
      }
    },
    [currentUser.id, hydrateFromBackend, showToast, handleApiFailure]
  );

  const submitExceptionForApproval = useCallback(
    async (exceptionId: string) => {
      try {
        const { approval } = await apiSubmitExceptionForApproval(exceptionId, currentUser.id);
        await hydrateFromBackend(false);
        showToast(
          `Created ${approval.id}`,
          `Submitted by ${currentUser.name} and queued in Approval Centre.`,
          'info'
        );
      } catch (err) {
        handleApiFailure(`Failed to submit ${exceptionId}`, err);
      }
    },
    [currentUser.id, currentUser.name, hydrateFromBackend, showToast, handleApiFailure]
  );

  const rerunInvestigation = useCallback(
    async (exceptionId: string) => {
      try {
        const { exception } = await apiReverifyInvestigation(exceptionId, currentUser.id);
        await hydrateFromBackend(false);
        showToast(
          'Re-verification complete',
          `${exception.id} confidence verified at ${exception.agentConfidence}%.`,
          'info'
        );
      } catch (err) {
        handleApiFailure(`Re-verification failed for ${exceptionId}`, err);
      }
    },
    [currentUser.id, hydrateFromBackend, showToast, handleApiFailure]
  );

  const startReconciliation = useCallback(async () => {
    if (isReconciling) return;
    setIsReconciling(true);
    setReconcileProgress(25);
    setReconcileStage('Sending period scope to FinOps Reconciliation Backend…');

    try {
      setReconcileProgress(60);
      setReconcileStage('Executing deterministic 3-way matching & persisting SQLite state…');
      const result = await apiStartReconciliation(period, currentUser.id);
      setReconcileProgress(90);
      await hydrateFromBackend(false);
      setReconcileProgress(100);
      showToast(
        `Reconciliation Run ${result.run.id} Complete`,
        `${result.run.matchedCount}/${result.run.recordsProcessed} records matched · ${result.summary.openExceptionsCount} open exceptions.`,
        result.summary.openExceptionsCount > 0 ? 'info' : 'success'
      );
    } catch (err) {
      handleApiFailure('Reconciliation run failed', err);
    } finally {
      if (mountedRef.current) {
        setIsReconciling(false);
        setReconcileStage('');
      }
    }
  }, [isReconciling, period, currentUser.id, hydrateFromBackend, showToast, handleApiFailure]);

  const updateSettings = useCallback(
    async (next: Partial<OrgSettings>) => {
      try {
        await apiUpdateSettings({ ...next, updatedByUserId: currentUser.id });
        await hydrateFromBackend(false);
        showToast(
          'Policy settings saved',
          'Persisted matching thresholds and guardrails to database.',
          'success'
        );
      } catch (err) {
        handleApiFailure('Failed to save settings', err);
      }
    },
    [currentUser.id, hydrateFromBackend, showToast, handleApiFailure]
  );

  const value = useMemo<FinOpsContextValue>(
    () => ({
      activePage,
      period,
      selectedExceptionId,
      bankTransactions,
      invoices,
      purchaseOrders,
      exceptions,
      approvals,
      reconRuns,
      agentActivity,
      auditLog,
      settings,
      availableUsers,
      currentUser,
      isLoading,
      loadError,
      isReconciling,
      reconcileStage,
      reconcileProgress,
      toast,
      dismissToast,
      reloadData,
      switchUser,
      setPeriod,
      navigate,
      selectException,
      startReconciliation,
      approveRequest,
      rejectRequest,
      submitExceptionForApproval,
      rerunInvestigation,
      updateSettings,
    }),
    [
      activePage,
      period,
      selectedExceptionId,
      bankTransactions,
      invoices,
      purchaseOrders,
      exceptions,
      approvals,
      reconRuns,
      agentActivity,
      auditLog,
      settings,
      availableUsers,
      currentUser,
      isLoading,
      loadError,
      isReconciling,
      reconcileStage,
      reconcileProgress,
      toast,
      dismissToast,
      reloadData,
      switchUser,
      navigate,
      selectException,
      startReconciliation,
      approveRequest,
      rejectRequest,
      submitExceptionForApproval,
      rerunInvestigation,
      updateSettings,
    ]
  );

  return <FinOpsContext.Provider value={value}>{children}</FinOpsContext.Provider>;
};

export function useFinOps(): FinOpsContextValue {
  const ctx = useContext(FinOpsContext);
  if (!ctx) throw new Error('useFinOps must be used within FinOpsProvider');
  return ctx;
}
