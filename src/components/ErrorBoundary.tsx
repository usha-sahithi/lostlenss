import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('LOSTLENS crashed:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-ice/60 px-4 text-center">
          <div className="card max-w-md p-8">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-error-light text-error">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            </span>
            <h1 className="mt-4 text-xl font-extrabold text-navy">Something went wrong</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">
              The page hit an unexpected error and couldn't continue. Reloading usually fixes this.
              Your saved data is safe.
            </p>
            <p className="mt-3 break-words rounded-lg bg-softgrey px-3 py-2 text-left text-xs text-ink/60">
              {this.state.message}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button className="btn-secondary" onClick={() => window.location.assign('/')}>Go Home</button>
              <button className="btn-primary" onClick={() => window.location.reload()}>Reload Page</button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
