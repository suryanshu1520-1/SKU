import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw, X } from 'lucide-react';
import { Button, Notice, Panel } from './ui';
import { bumpLazyRetryGeneration, isChunkLoadError } from '../lib/lazyWithRetry';

export interface RouteErrorBoundaryProps {
  children: React.ReactNode;
  /** Resets any caught error state whenever this value changes (e.g., route/pageKey). */
  resetKey?: string | number;
  onNavigateArena?: () => void;
  onNavigateHome?: () => void;
  onReload?: () => void;
}

interface BoundaryState {
  hasError: boolean;
  error: Error | null;
  retryCount: number;
}

/**
 * Isolates route-level render and lazy chunk failures inside <main> so Dock, TopBar, and TabBar
 * remain mounted and interactive. Automatically resets when resetKey (pageKey) changes.
 */
export class RouteErrorBoundary extends React.Component<RouteErrorBoundaryProps, BoundaryState> {
  state: BoundaryState = {
    hasError: false,
    error: null,
    retryCount: 0,
  };

  static getDerivedStateFromError(error: Error): Partial<BoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[RouteErrorBoundary] Route error:', error, info);
  }

  componentDidUpdate(prevProps: RouteErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      bumpLazyRetryGeneration();
      this.setState({ hasError: false, error: null });
    }
  }

  private handleRetry = () => {
    bumpLazyRetryGeneration();
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryCount: prev.retryCount + 1,
    }));
  };

  private handleReload = () => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }
    window.location.reload();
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

    const chunkFailure = isChunkLoadError(this.state.error);
    const title = chunkFailure ? 'This page could not be loaded' : 'Something went wrong on this page';
    const noticeText = chunkFailure
      ? 'A newer version of Tark may be available, or your connection dropped while opening this page.'
      : 'This section hit an unexpected problem. Any test or progress saved in this browser is still safe.';

    return (
      <div className="mx-auto grid min-h-[55vh] max-w-lg place-items-center px-4 py-10">
        <Panel role="alert" aria-live="assertive" className="w-full p-6 md:p-8">
          <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">{title}</h1>
          <Notice tone={chunkFailure ? 'warn' : 'bad'} icon={AlertTriangle} className="mt-4">
            {noticeText}
          </Notice>
          <p className="mt-3 text-sm leading-relaxed text-ink-3">
            You can try loading this page again, reload to get the latest version, or switch to another tab from the navigation bar.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <Button variant="primary" icon={RotateCcw} onClick={this.handleRetry}>
              Try again
            </Button>
            <Button variant="secondary" icon={RefreshCw} onClick={this.handleReload}>
              Reload page
            </Button>
            {this.props.onNavigateArena && (
              <Button variant="quiet" onClick={this.handleReturnToArena}>
                Go to the arena
              </Button>
            )}
            {this.props.onNavigateHome && (
              <Button variant="quiet" onClick={this.handleGoHome}>
                Go home
              </Button>
            )}
          </div>
        </Panel>
      </div>
    );
  }
}

export interface ModalErrorBoundaryProps {
  children: React.ReactNode;
  /** Human-readable name of the modal or view (e.g., "Daily challenge", "Exam hall"). */
  label?: string;
  /** Called when the user dismisses the failed modal or exits back to the previous view. */
  onDismiss: () => void;
  /** Custom label for the dismiss button (defaults to "Close"). */
  dismissLabel?: string;
  /** 'overlay' renders a fixed modal backdrop; 'inline' renders inside the current container (e.g., ExamHall). */
  layout?: 'overlay' | 'inline';
  /** Resets error state whenever this value changes. */
  resetKey?: string | number | null;
  onReload?: () => void;
}

/**
 * Isolates lazy modal overlays and embedded lazy views (such as ExamHall) so failures do not
 * unmount the underlying page or navigation shell.
 */
export class ModalErrorBoundary extends React.Component<ModalErrorBoundaryProps, BoundaryState> {
  state: BoundaryState = {
    hasError: false,
    error: null,
    retryCount: 0,
  };

  static getDerivedStateFromError(error: Error): Partial<BoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ModalErrorBoundary] Boundary error:', this.props.label ?? 'modal', error, info);
  }

  componentDidUpdate(prevProps: ModalErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      bumpLazyRetryGeneration();
      this.setState({ hasError: false, error: null });
    }
  }

  private handleRetry = () => {
    bumpLazyRetryGeneration();
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryCount: prev.retryCount + 1,
    }));
  };

  private handleReload = () => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }
    window.location.reload();
  };

  private handleDismiss = () => {
    bumpLazyRetryGeneration();
    this.setState({ hasError: false, error: null });
    this.props.onDismiss();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return <React.Fragment key={this.state.retryCount}>{this.props.children}</React.Fragment>;
    }

    const layout = this.props.layout ?? 'overlay';
    const chunkFailure = isChunkLoadError(this.state.error);
    const label = this.props.label;
    const title = label ? `Could not open ${label}` : 'Could not open this view';
    const noticeText = chunkFailure
      ? 'This view failed to load. Check your connection or reload to fetch the latest version.'
      : 'Something went wrong while opening this view. Your current page is unaffected.';
    const dismissLabel = this.props.dismissLabel ?? 'Close';

    const containerClass =
      layout === 'overlay'
        ? 'fixed inset-0 z-50 grid place-items-center bg-canvas/80 px-4 py-8 backdrop-blur-xs'
        : 'mx-auto grid min-h-[55vh] max-w-lg place-items-center px-4 py-10';

    return (
      <div className={containerClass}>
        <Panel
          role={layout === 'overlay' ? 'alertdialog' : 'alert'}
          aria-modal={layout === 'overlay' ? true : undefined}
          aria-live="assertive"
          className="w-full max-w-md p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-serif text-xl font-medium tracking-tight text-ink">{title}</h2>
            {layout === 'overlay' && (
              <button
                type="button"
                aria-label={dismissLabel}
                onClick={this.handleDismiss}
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-raised/60 hover:text-ink"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <Notice tone={chunkFailure ? 'warn' : 'bad'} icon={AlertTriangle} className="mt-3.5">
            {noticeText}
          </Notice>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Button variant="primary" icon={RotateCcw} onClick={this.handleRetry}>
              Try again
            </Button>
            <Button variant="secondary" onClick={this.handleDismiss}>
              {dismissLabel}
            </Button>
            {chunkFailure && (
              <Button variant="quiet" icon={RefreshCw} onClick={this.handleReload}>
                Reload page
              </Button>
            )}
          </div>
        </Panel>
      </div>
    );
  }
}

export { RouteErrorBoundary as ErrorBoundary };
export default RouteErrorBoundary;
