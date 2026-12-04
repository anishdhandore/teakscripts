import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

/**
 * Catches a crash anywhere in the app and shows a way out, instead of a blank page.
 * Saved work is safe: edits are stored in the account as they're made.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Kept in the browser console so the cause can be reported; no data leaves the page.
    console.error('TeakScripts crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="crash" role="alert">
        <h1>Something went wrong.</h1>
        <p>Your saved resumes are safe. Reloading the page usually fixes this.</p>
        <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}
