import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Eye, EyeOff, Loader2, SlidersHorizontal, X } from 'lucide-react';
import { computeScrollFades } from '../../lib/url-tabs';

/**
 * The shared interface kit. Every page outside the exam hall builds from these,
 * so a button, a tab or a dialog looks and behaves the same wherever it appears.
 */

type IconType = React.ComponentType<{ className?: string; strokeWidth?: number }>;

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/* ── Buttons ─────────────────────────────────────────────────────────── */

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/** Extends what a finger can hit without changing how big the control looks. */
const TOUCH_AREA = 'max-md:after:absolute max-md:after:-inset-1 max-md:after:content-[""]';

const BUTTON_BASE =
  'inline-flex items-center justify-center whitespace-nowrap rounded-md font-sans font-medium transition-colors duration-150 cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-45';

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-gold text-on-gold font-semibold hover:bg-ink',
  secondary: 'border border-line-strong text-ink hover:border-gold/60 hover:bg-raised/60',
  quiet: 'text-ink-2 hover:text-ink hover:bg-raised/60',
  danger: 'border border-bad/40 text-bad hover:bg-bad/10',
};

const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: `h-9 md:h-8 px-3 gap-1.5 text-ui relative ${TOUCH_AREA}`,
  md: 'h-11 md:h-10 px-4 gap-2 text-sm',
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
        // A caller that places the button itself (inside a field, say) keeps its own position.
        !className?.includes('absolute') && 'relative',
        TOUCH_AREA,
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
  /** A phone keeps one short action beside the title. Set this when they need a row of their own. */
  actionsBelow?: boolean;
  className?: string;
}

export function PageHeader({ title, description, meta, actions, actionsBelow, className }: PageHeaderProps) {
  return (
    <header className={cx('mb-5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 md:mb-8', className)}>
      <h1 className={cx('self-center font-serif text-[1.75rem] font-medium leading-tight tracking-tight text-ink text-balance md:text-4xl', (!actions || actionsBelow) && 'max-md:col-span-2')}>{title}</h1>
      {(description || meta) && (
        <div className="max-md:col-span-2 max-md:row-start-2 md:col-start-1">
          {description && <p className="mt-2 max-w-[62ch] text-pretty text-sm leading-relaxed text-ink-2 md:text-base">{description}</p>}
          {meta && <div className="mt-2 text-ui text-ink-3">{meta}</div>}
        </div>
      )}
      {actions && (
        <div className={cx('flex items-center gap-2 md:col-start-2 md:row-span-2 md:row-start-1 md:self-end', actionsBelow && 'max-md:col-span-2 max-md:row-start-3 max-md:mt-4 max-md:*:flex-1')}>{actions}</div>
      )}
    </header>
  );
}

export function SectionHeading({ title, description, actions, className }: Omit<PageHeaderProps, 'meta' | 'actionsBelow'>) {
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
  subtitle?: string;
  icon?: IconType;
  count?: number | string;
}

type TabFadeSurface = 'canvas' | 'panel' | 'well';

const TAB_FADE_SURFACE: Record<TabFadeSurface, string> = {
  canvas: 'from-canvas via-canvas/85',
  panel: 'from-panel via-panel/85',
  well: 'from-well via-well/85',
};

interface TabsProps<T extends string> {
  items: Array<TabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
  /** Additional classes for the inner scrollable tablist element. */
  listClassName?: string;
  /** Surface token behind the tab strip so edge fades blend cleanly. */
  fadeSurface?: TabFadeSurface;
  /** Optional prefix for each tab button's `id` (`${idPrefix}-${id}`). */
  idPrefix?: string;
  /** Optional `aria-controls` target shared by the tabs. */
  panelId?: string;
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

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
  className,
  listClassName,
  fadeSurface = 'canvas',
  idPrefix,
  panelId,
}: TabsProps<T>) {
  const { onKeyDown, setRef } = useRovingKeys(items.map((item) => item.id), value, onChange);
  const listRef = useRef<HTMLDivElement>(null);
  const [fades, setFades] = useState({ left: false, right: false });
  const hasSubtitles = items.some((item) => Boolean(item.subtitle));

  const updateFades = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const next = computeScrollFades(list.scrollLeft, list.scrollWidth, list.clientWidth);
    setFades((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
  }, []);

  // On a phone the row scrolls sideways, so bring the chosen tab into it without moving the page.
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab) list.scrollLeft = tab.offsetLeft - list.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
    updateFades();
  }, [value, items.length, updateFades]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    updateFades();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateFades);
      observer.observe(list);
    }
    window.addEventListener('resize', updateFades);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) updateFades();
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener('resize', updateFades);
    };
  }, [updateFades]);

  return (
    <div className={cx(!className?.includes('sticky') && 'relative', className)}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        onScroll={updateFades}
        className={cx('no-scrollbar flex gap-6 overflow-x-auto border-b border-line', listClassName)}
      >
        {items.map(({ id, label: text, subtitle, icon: Icon, count }) => {
          const selected = id === value;
          return (
            <button
              key={id}
              ref={setRef(id)}
              id={idPrefix ? `${idPrefix}-${id}` : undefined}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(id)}
              className={cx(
                'relative -mb-px inline-flex shrink-0 border-b-2 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-offset-[-2px]',
                hasSubtitles ? 'min-h-11 items-center gap-2 py-2.5 text-left md:items-start md:gap-2.5 md:py-3.5' : 'h-11 items-center gap-2',
                selected ? 'border-gold text-ink' : 'border-transparent text-ink-3 hover:text-ink'
              )}
            >
              {Icon && <Icon className={cx('size-4 shrink-0', hasSubtitles && 'md:mt-0.5', selected && hasSubtitles && 'text-gold')} />}
              {hasSubtitles ? (
                <span className="min-w-0">
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <span>{text}</span>
                    {count !== undefined && <span className="text-xs tabular-nums text-ink-3">{count}</span>}
                  </span>
                  {subtitle && <span className="mt-0.5 hidden text-xs font-normal leading-snug text-ink-3 md:block">{subtitle}</span>}
                </span>
              ) : (
                <>
                  {text}
                  {count !== undefined && <span className="text-xs tabular-nums text-ink-3">{count}</span>}
                </>
              )}
            </button>
          );
        })}
      </div>
      {fades.left && (
        <div
          aria-hidden="true"
          data-scroll-fade="left"
          className={cx('pointer-events-none absolute top-0 bottom-px left-0 w-8 bg-gradient-to-r to-transparent', TAB_FADE_SURFACE[fadeSurface])}
        />
      )}
      {fades.right && (
        <div
          aria-hidden="true"
          data-scroll-fade="right"
          className={cx('pointer-events-none absolute top-0 bottom-px right-0 w-8 bg-gradient-to-l to-transparent', TAB_FADE_SURFACE[fadeSurface])}
        />
      )}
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
              'inline-flex h-10 md:h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[5px] px-3 text-ui font-medium transition-colors duration-150 cursor-pointer',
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
  // Phones zoom the page when a field's text is under 16px.
  'h-11 md:h-10 w-full rounded-md border border-line-strong bg-well px-3 font-sans text-base md:text-sm text-ink placeholder:text-ink-3 transition-colors duration-150 hover:border-gold/40 focus:border-gold focus:outline-none disabled:opacity-50';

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

/** A search box with its filters. A phone tucks the filters behind a button so the results stay in view. */
export function SearchFilters({ search, active, children, className }: { search: React.ReactNode; active: number; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={className}>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">{search}</div>
        <Button className="md:hidden" icon={SlidersHorizontal} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          Filters{active > 0 ? ` (${active})` : ''}
        </Button>
      </div>
      <div id={id} className={cx('mt-4 grid grid-cols-2 gap-3 md:grid-cols-3', !open && 'max-md:hidden')}>{children}</div>
    </div>
  );
}

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  hint?: string;
  action?: React.ReactNode;
  disabled?: boolean;
}

export function PasswordField({ label, value, onChange, autoComplete, hint, action, disabled }: PasswordFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} hint={hint} action={action}>
      {(id) => (
        <div className="relative">
          <input
            id={id}
            type={shown ? 'text' : 'password'}
            required
            minLength={6}
            autoComplete={autoComplete}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            className={cx(fieldClass, 'pr-11')}
          />
          <IconButton label={shown ? 'Hide password' : 'Show password'} icon={shown ? EyeOff : Eye} onClick={() => setShown((v) => !v)} className="absolute right-0.5 top-0.5" />
        </div>
      )}
    </Field>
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
  /** Extra buttons beside Close. */
  actions?: React.ReactNode;
  className?: string;
  /** When this changes, the content scrolls back to the top. */
  scrollKey?: string | number;
}

const DIALOG_SIZE = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

export function Dialog({ isOpen, onClose, title, description, footer, children, size = 'sm', actions, className, scrollKey }: DialogProps) {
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
              DIALOG_SIZE[size],
              className
            )}
          >
            <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
              <div className="min-w-0">
                <h2 id={`${id}-title`} className="text-lg font-semibold leading-snug text-ink">{title}</h2>
                {description && <p id={`${id}-description`} className="mt-1 text-sm leading-relaxed text-ink-2">{description}</p>}
              </div>
              <div className="-mr-2 -mt-1.5 flex shrink-0 items-center">
                {actions}
                <IconButton label="Close" icon={X} onClick={onClose} />
              </div>
            </div>
            {children && <div key={scrollKey} className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>}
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
