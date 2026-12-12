import { Suspense, lazy, useEffect, useSyncExternalStore } from 'react';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LandingPage } from './pages/LandingPage';

const Dashboard = lazy(() => import('./Dashboard'));

const onHashChange = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function App() {
  // ponytail: one hash switch, add a router when pages need their own URLs
  const inApp = useSyncExternalStore(onHashChange, () => window.location.hash) === '#app';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [inApp]);

  return (
    <ErrorBoundary>
      {inApp ? (
        <Suspense fallback={<p role="status" className="p-8 text-sm text-muted">Loading dashboard…</p>}>
          <Dashboard />
        </Suspense>
      ) : (
        <LandingPage />
      )}
    </ErrorBoundary>
  );
}

export default App;
