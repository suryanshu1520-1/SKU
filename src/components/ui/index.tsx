import React, { useCallback, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Loader2, X } from 'lucide-react';

/**
 * The shared interface kit. Every page outside the exam hall builds from these,
 * so a button, a tab or a dialog looks and behaves the same wherever it appears.
 */

type IconType = React.ComponentType<{ className?: string; strokeWidth?: number }>;

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/* ── Buttons ─────────────────────────────────────────────────────────── */

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_BASE =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md font-sans font-medium transition-colors duration-150 cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-45';

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-gold text-on-gold font-semibold hover:bg-ink',
  secondary: 'border border-line-strong text-ink hover:border-gold/60 hover:bg-raised/60',
  quiet: 'text-ink-2 hover:text-ink hover:bg-raised/60',
  danger: 'border border-bad/40 text-bad hover:bg-bad/10',
};

const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 gap-1.5 text-ui',
  md: 'h-10 px-4 gap-2 text-sm',
  lg: 'h-12 px-5 gap-2 text-base',
};

export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', className = '') {
  return cx(BUTTON_BASE, BUTTON_VARIANT[variant], BUTTON_SIZE[size], className);
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconType;
  iconRight?: IconType;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, iconRight: IconRight, loading, className, children, disabled, type = 'button', ...rest },
  ref
) {
  const iconClass = size === 'sm' ? 'size-3.5 shrink-0' : 'size-4 shrink-0';
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass(variant, size, className)} {...rest}>
      {loading ? <Loader2 className={cx(iconClass, 'animate-spin')} /> : Icon && <Icon className={iconClass} />}
      {children}
      {IconRight && !loading && <IconRight className={iconClass} />}
    </button>
  );
});

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: IconType;
  pressed?: boolean;
}

export function IconButton({ label, icon: Icon, pressed, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cx(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-md transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45',
        pressed ? 'bg-gold/10 text-gold' : 'text-ink-3 hover:bg-raised/60 hover:text-ink',
        className
      )}
      {...rest}
    >
      <Icon className="size-4" />
    </button>
  );
}

/* ── Page header ─────────────────────────────────────────────────────── */

interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** One quiet line of facts under the description. */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, description, meta, actions, className }: PageHeaderProps) {
  return (
    <header className={cx('mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight text-ink text-balance md:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-ink-2 md:text-base">{description}</p>}
        {meta && <div className="mt-2 text-ui text-ink-3">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionHeading({ title, description, actions, className }: Omit<PageHeaderProps, 'meta'>) {
  return (
    <div className={cx('mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2', className)}>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold leading-snug text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ── Panels, badges and notices ──────────────────────────────────────── */

export function Panel({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('rounded-lg border border-line bg-panel', className)} {...rest}>
      {children}
    </div>
  );
}

type Tone = 'neutral' | 'gold' | 'info' | 'good' | 'warn' | 'bad';

const TONE: Record<Tone, string> = {
  neutral: 'border-line text-ink-2',
  gold: 'border-line-strong bg-gold/10 text-gold',
  info: 'border-cyan/25 bg-cyan/10 text-cyan',
  good: 'border-good/25 bg-good/10 text-good',
  warn: 'border-warn/25 bg-warn/10 text-warn',
  bad: 'border-bad/25 bg-bad/10 text-bad',
};

export function Badge({ tone = 'neutral', className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cx('inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md border px-2 text-xs font-medium', TONE[tone], className)}>
      {children}
    </span>
  );
}

export function Notice({ tone = 'neutral', icon: Icon, className, children, role }: { tone?: Tone; icon?: IconType; className?: string; children: React.ReactNode; role?: string }) {
  return (
    <div role={role} className={cx('flex items-start gap-2.5 rounded-md border px-3.5 py-3 text-sm leading-relaxed', TONE[tone], className)}>
      {Icon && <Icon className="mt-0.5 size-4 shrink-0" />}
      <div className="min-w-0 flex-1 text-ink-2">{children}</div>
    </div>
  );
}

/* ── Tabs and segmented control ──────────────────────────────────────── */

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: IconType;
  count?: number | string;
}

interface TabsProps<T extends string> {
  items: Array<TabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}

function useRovingKeys<T extends string>(ids: T[], value: T, onChange: (id: T) => void) {
  const refs = useRef(new Map<T, HTMLButtonElement>());
  const onKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      const index = ids.indexOf(value);
      const next =
        event.key === 'ArrowRight' || event.key === 'ArrowDown' ? index + 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? index - 1
        : event.key === 'Home' ? 0
        : event.key === 'End' ? ids.length - 1
        : null;
      if (next === null) return;
      event.preventDefault();
      const id = ids[(next + ids.length) % ids.length];
      onChange(id);
      refs.current.get(id)?.focus();
    },
    [ids, value, onChange]
  );
  const setRef = (id: T) => (node: HTMLButtonElement | null) => {
    if (node) refs.current.set(id, node);
    else refs.current.delete(id);
  };
  return { onKeyDown, setRef };
}

export function Tabs<T extends string>({ items, value, onChange, label, className }: TabsProps<T>) {
  const { onKeyDown, setRef } = useRovingKeys(items.map((item) => item.id), value, onChange);
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cx('no-scrollbar flex gap-6 overflow-x-auto border-b border-line', className)}>
      {items.map(({ id, label: text, icon: Icon, count }) => {
        const selected = id === value;
        return (
          <button
            key={id}
            ref={setRef(id)}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(id)}
            className={cx(
              'relative -mb-px inline-flex h-11 shrink-0 items-center gap-2 border-b-2 text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-offset-[-2px]',
              selected ? 'border-gold text-ink' : 'border-transparent text-ink-3 hover:text-ink'
            )}
          >
            {Icon && <Icon className="size-4" />}
            {text}
            {count !== undefined && <span className="text-xs tabular-nums text-ink-3">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented<T extends string>({ items, value, onChange, label, className }: TabsProps<T>) {
  const { onKeyDown, setRef } = useRovingKeys(items.map((item) => item.id), value, onChange);
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={cx('inline-flex rounded-md border border-line bg-well p-0.5', className)}>
      {items.map(({ id, label: text, icon: Icon, count }) => {
        const selected = id === value;
        return (
          <button
            key={id}
            ref={setRef(id)}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(id)}
            className={cx(
              'inline-flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[5px] px-3 text-ui font-medium transition-colors duration-150 cursor-pointer',
              selected ? 'bg-raised text-ink' : 'text-ink-3 hover:text-ink'
            )}
          >
            {Icon && <Icon className="size-3.5" />}
            {text}
            {count !== undefined && <span className="text-xs tabular-nums text-ink-3">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ── Fields ──────────────────────────────────────────────────────────── */

export const fieldClass =
  'h-10 w-full rounded-md border border-line-strong bg-well px-3 font-sans text-sm text-ink placeholder:text-ink-3 transition-colors duration-150 hover:border-gold/40 focus:border-gold focus:outline-none disabled:opacity-50';

export function Field({ label, hint, action, children }: { label: string; hint?: React.ReactNode; action?: React.ReactNode; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-ui font-medium text-ink-2">{label}</label>
        {action}
      </div>
      {children(id)}
      {hint && <p className="mt-1.5 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

/* ── Dialog ──────────────────────────────────────────────────────────── */

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keeps keyboard focus inside an open overlay, closes on Escape, and gives focus back afterwards. */
export function useOverlay(isOpen: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => {
      const node = ref.current;
      if (node && !node.contains(document.activeElement)) {
        (node.querySelector<HTMLElement>('[data-autofocus]') ?? node).focus({ preventScroll: true });
      }
    });
    const onKeyDown = (event: KeyboardEvent) => {
      const node = ref.current;
      if (!node) return;
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((item) => item.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, [isOpen]);

  return ref;
}

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Buttons, right-aligned under the content. */
  footer?: React.ReactNode;
  children?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const DIALOG_SIZE = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

export function Dialog({ isOpen, onClose, title, description, footer, children, size = 'sm' }: DialogProps) {
  const ref = useOverlay(isOpen, onClose);
  const reduced = useReducedMotion();
  const id = useId();
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[500] flex items-end justify-center p-0 font-sans sm:items-center sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-canvas/80"
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-title`}
            aria-describedby={description ? `${id}-description` : undefined}
            tabIndex={-1}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={cx(
              'relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-lg border border-line-strong bg-panel text-ink shadow-pop outline-none sm:max-h-[86dvh] sm:rounded-lg',
              DIALOG_SIZE[size]
            )}
          >
            <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
              <div className="min-w-0">
                <h2 id={`${id}-title`} className="text-lg font-semibold leading-snug text-ink">{title}</h2>
                {description && <p id={`${id}-description`} className="mt-1 text-sm leading-relaxed text-ink-2">{description}</p>}
              </div>
              <IconButton label="Close" icon={X} onClick={onClose} className="-mr-2 -mt-1.5" />
            </div>
            {children && <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>}
            {footer && <div className="flex flex-col-reverse gap-2 px-5 pb-5 pt-2 sm:flex-row sm:justify-end sm:px-6">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* ── Loading ─────────────────────────────────────────────────────────── */

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx('animate-pulse rounded-md bg-raised/60 motion-reduce:animate-none', className)} />;
}
