import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Button, Panel } from './ui';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Resets any caught error state whenever this value changes (e.g., route/pageKey). */
  resetKey?: string | number;
  /** 'root' wraps the entire app; 'route' wraps the lazy route outlet. */
  scope?: 'root' | 'route';
  onNavigateArena?: () => void;
  onNavigateHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  retryCount: number;
}

function isChunkLoadError(error: Error | null): boolean {
  if (!error) return false;
  const text = `${error.name} ${error.message}`;
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(text);
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    retryCount: 0,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  private handleRetry = () => {
    if (this.props.scope === 'root' || isChunkLoadError(this.state.error)) {
      window.location.reload();
      return;
    }
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryCount: prev.retryCount + 1,
    }));
  };

  private handleReturnToArena = () => {
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryCount: prev.retryCount + 1,
    }));
    this.props.onNavigateArena?.();
  };

  private handleGoHome = () => {
    if (this.props.onNavigateHome) {
      this.setState((prev) => ({
        hasError: false,
        error: null,
        retryCount: prev.retryCount + 1,
      }));
      this.props.onNavigateHome();
      return;
    }
    window.location.assign('/');
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return <React.Fragment key={this.state.retryCount}>{this.props.children}</React.Fragment>;
    }

    const scope = this.props.scope ?? 'route';
    const chunkFailure = isChunkLoadError(this.state.error);
    const title = chunkFailure
      ? 'This page did not load'
      : scope === 'root'
        ? 'Something went wrong'
        : 'Something broke on this page';
    const description = chunkFailure
      ? 'Check your connection, then load it again.'
      : 'Any test you had open is still saved in this browser. Try again, or go somewhere else.';

    const wrapperClass =
      scope === 'root'
        ? 'grid min-h-dvh place-items-center bg-canvas px-4 py-12 font-sans text-ink'
        : 'mx-auto grid min-h-[55vh] max-w-lg place-items-center px-4 py-10';

    return (
      <div className={wrapperClass}>
        <Panel role="alert" aria-live="assertive" className="w-full max-w-lg p-6 md:p-8">
          <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">{description}</p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {scope === 'root' ? (
              <>
                <Button variant="primary" icon={RotateCcw} onClick={this.handleRetry}>
                  Load again
                </Button>
                <Button variant="secondary" onClick={this.handleGoHome}>
                  Go home
                </Button>
              </>
            ) : (
              <>
                <Button variant="primary" icon={RotateCcw} onClick={this.handleRetry}>
                  {chunkFailure ? 'Load again' : 'Try again'}
                </Button>
                {this.props.onNavigateArena && (
                  <Button variant="secondary" onClick={this.handleReturnToArena}>
                    Go to the arena
                  </Button>
                )}
                {this.props.onNavigateHome && (
                  <Button variant="quiet" onClick={this.handleGoHome}>
                    Go home
                  </Button>
                )}
              </>
            )}
          </div>
        </Panel>
      </div>
    );
  }
}

export default ErrorBoundary;
