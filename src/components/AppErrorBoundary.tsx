import React from 'react';

export interface AppErrorBoundaryProps {
  children: React.ReactNode;
  onReload?: () => void;
  onGoHome?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * Standalone top-level error boundary mounted in src/main.tsx.
 * Intentionally avoids App context, UI kit, and icon dependencies so it can still render
 * even if providers, stylesheets, or shared modules fail.
 */
export class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[AppErrorBoundary] Uncaught application error:', error, info);
  }

  private handleReload = () => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }
    window.location.reload();
  };

  private handleGoHome = () => {
    if (this.props.onGoHome) {
      this.props.onGoHome();
      return;
    }
    window.location.assign('/');
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="grid min-h-dvh place-items-center bg-canvas px-4 py-12 font-sans text-ink"
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: '3rem 1rem',
          backgroundColor: '#0b1220',
          color: '#f4f1ea',
          fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          role="alert"
          aria-live="assertive"
          className="w-full max-w-lg rounded-lg border border-line bg-panel p-6 md:p-8"
          style={{
            width: '100%',
            maxWidth: '32rem',
            borderRadius: '0.5rem',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            backgroundColor: '#121b2e',
            padding: '1.75rem',
          }}
        >
          <h1
            className="font-serif text-2xl font-medium tracking-tight text-ink"
            style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600, lineHeight: 1.25 }}
          >
            Something went wrong
          </h1>
          <p
            className="mt-2 text-sm leading-relaxed text-ink-2"
            style={{ marginTop: '0.75rem', fontSize: '0.9375rem', lineHeight: 1.6, color: '#cbd5e1' }}
          >
            Tark ran into an unexpected problem while loading this screen. Any progress saved in this
            browser is still safe. Reload the page to continue.
          </p>
          <div
            className="mt-6 flex flex-wrap items-center gap-2.5"
            style={{ marginTop: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}
          >
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-gold px-4 text-sm font-semibold text-on-gold transition-colors hover:bg-ink"
              style={{
                height: '2.5rem',
                padding: '0 1rem',
                borderRadius: '0.375rem',
                border: 'none',
                backgroundColor: '#d4a853',
                color: '#072e63',
                fontWeight: 600,
                fontSize: '0.875rem',
                cursor: 'pointer',
              }}
            >
              Reload page
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-line-strong px-4 text-sm font-medium text-ink transition-colors hover:border-gold/60 hover:bg-raised/60"
              style={{
                height: '2.5rem',
                padding: '0 1rem',
                borderRadius: '0.375rem',
                border: '1px solid rgba(255, 255, 255, 0.24)',
                backgroundColor: 'transparent',
                color: '#f4f1ea',
                fontWeight: 500,
                fontSize: '0.875rem',
                cursor: 'pointer',
              }}
            >
              Go home
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default AppErrorBoundary;
