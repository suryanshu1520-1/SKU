import React from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { Button } from './ui';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  variant?: 'root' | 'route';
  resetKey?: string | number;
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

function isChunkLoadError(error: Error | null): boolean {
  if (!error) return false;
  const msg = `${error.name || ''} ${error.message || ''}`.toLowerCase();
  return (
    msg.includes('dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    msg.includes('chunkloaderror') ||
    msg.includes('failed to fetch')
  );
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.variant || 'route'}] Uncaught error:`, error, errorInfo);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onGoHome) {
      this.props.onGoHome();
    } else {
      window.location.assign('/');
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isRoot = this.props.variant === 'root';
    const chunkFailure = isChunkLoadError(this.state.error);

    return (
      <div
        role="alert"
        className={
          isRoot
            ? 'grid min-h-dvh place-items-center bg-canvas px-4 py-12 text-ink'
            : 'mx-auto grid min-h-[55vh] max-w-lg place-content-center px-4 py-12 text-center'
        }
      >
        <div className="w-full max-w-md rounded-xl border border-line-strong bg-panel p-6 text-center shadow-pop md:p-8">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-bad/30 bg-bad/10 text-bad">
            <AlertTriangle className="size-6" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-medium text-ink">
            {chunkFailure ? 'This page needs a fresh reload' : 'Something went wrong'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">
            {chunkFailure
              ? 'A newer version of Tark may have been deployed, or your connection interrupted loading this view. Reloading the page usually fixes it right away.'
              : 'An unexpected error interrupted this screen. Your saved progress has not been erased — you can try again, reload, or return home.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {!chunkFailure && (
              <Button variant="secondary" icon={RefreshCw} onClick={this.handleRetry}>
                Try again
              </Button>
            )}
            <Button variant="primary" icon={RefreshCw} onClick={this.handleReload}>
              Reload page
            </Button>
            <Button variant="quiet" icon={Home} onClick={this.handleGoHome}>
              Go home
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
