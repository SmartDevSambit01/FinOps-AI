import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'The page could not be displayed.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-stone/40 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded border border-bad/25 bg-white p-6 space-y-3">
            <div className="flex items-center gap-2 text-bad font-medium text-sm">
              <AlertTriangle className="h-4 w-4" />
              <span>Something went wrong</span>
            </div>
            <p className="text-sm text-soft leading-relaxed">
              This page hit an error:{' '}
              <span className="font-mono text-ink">{this.state.errorMessage}</span>
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-sm font-medium text-white hover:bg-black"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Try again</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
