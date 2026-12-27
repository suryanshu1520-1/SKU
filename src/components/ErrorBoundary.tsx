import React from 'react';
import { CircleAlert, Home, RotateCcw, Swords } from 'lucide-react';
import { Badge, Button, Panel } from './ui';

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
      ? 'This page could not be downloaded'
      : scope === 'root'
        ? 'Something went wrong'
        : 'This screen ran into an error';
    const description = chunkFailure
      ? 'A required app module failed to load. Check your connection or reload to fetch the latest version.'
      : 'Your saved quiz progress remains stored locally in this browser. You can retry or switch to another screen.';

    const wrapperClass =
      scope === 'root'
        ? 'grid min-h-dvh place-items-center bg-canvas px-4 py-12 font-sans text-ink'
        : 'mx-auto grid min-h-[55vh] max-w-lg place-items-center px-4 py-10';

    return (
      <div className={wrapperClass}>
        <Panel role="alert" aria-live="assertive" className="w-full max-w-lg p-6 md:p-8">
          <div className="flex items-center gap-2.5">
            <CircleAlert className="size-5 shrink-0 text-bad" aria-hidden="true" />
            <Badge tone="bad">{chunkFailure ? 'Load error' : 'Recovery'}</Badge>
          </div>
          <h1 className="mt-4 font-serif text-2xl font-medium tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">{description}</p>
          {this.state.error?.message && (
            <p className="mt-3 rounded-md border border-line bg-well px-3 py-2 text-xs text-ink-3 break-words">
              {this.state.error.message}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {scope === 'root' ? (
              <>
                <Button variant="primary" icon={RotateCcw} onClick={this.handleRetry}>
                  Reload
                </Button>
                <Button variant="secondary" icon={Home} onClick={this.handleGoHome}>
                  Go Home
                </Button>
              </>
            ) : (
              <>
                <Button variant="primary" icon={RotateCcw} onClick={this.handleRetry}>
                  {chunkFailure ? 'Reload' : 'Retry'}
                </Button>
                {this.props.onNavigateArena && (
                  <Button variant="secondary" icon={Swords} onClick={this.handleReturnToArena}>
                    Return to Arena
                  </Button>
                )}
                {this.props.onNavigateHome && (
                  <Button variant="quiet" icon={Home} onClick={this.handleGoHome}>
                    Go Home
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
