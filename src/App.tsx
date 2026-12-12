import React from 'react';
import { FinOpsProvider, useFinOps } from './store/finopsStore';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { OverviewPage } from './pages/OverviewPage';
import { ReconciliationPage } from './pages/ReconciliationPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { ExceptionsPage } from './pages/ExceptionsPage';
import { InvestigationsPage } from './pages/InvestigationsPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AgentActivityPage } from './pages/AgentActivityPage';
import { ReportsPage } from './pages/ReportsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { SettingsPage } from './pages/SettingsPage';

const ActiveView: React.FC = () => {
  const { activePage } = useFinOps();

  switch (activePage) {
    case 'overview':
      return <OverviewPage />;
    case 'reconciliation':
      return <ReconciliationPage />;
    case 'transactions':
      return <TransactionsPage />;
    case 'exceptions':
      return <ExceptionsPage />;
    case 'investigations':
      return <InvestigationsPage />;
    case 'approvals':
      return <ApprovalsPage />;
    case 'agent-activity':
      return <AgentActivityPage />;
    case 'reports':
      return <ReportsPage />;
    case 'audit-log':
      return <AuditLogPage />;
    case 'settings':
      return <SettingsPage />;
  }
};

export function App() {
  return (
    <ErrorBoundary>
      <FinOpsProvider>
        <AppShell>
          <ActiveView />
        </AppShell>
      </FinOpsProvider>
    </ErrorBoundary>
  );
}

export default App;
