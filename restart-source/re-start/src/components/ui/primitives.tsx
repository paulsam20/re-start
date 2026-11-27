import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useInView } from 'framer-motion';
import { X } from 'lucide-react';
import { useCalmMotion, EASE } from '../../lib/motion';
import { cx } from '../../lib/util';
import { useT } from '../../i18n';

/* ---------------- Logo ---------------- */
export function Logo({ dark = false, size = 'md' }: { dark?: boolean; size?: 'sm' | 'md' }) {
  return (
    <span className={cx('logo', dark && 'logo--dark', size === 'sm' && 'logo--sm')} dir="ltr">
      <span className="logo__mark" aria-hidden="true">
        <span />
      </span>
      <span className="logo__word">
        RE<span className="logo__colon">:</span>START
      </span>
    </span>
  );
}

/* ---------------- Reveal on scroll ---------------- */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className,
  as = 'div',
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: 'div' | 'section' | 'li' | 'article';
}) {
  const calm = useCalmMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={calm ? { opacity: 0 } : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-12% 0px -12% 0px' }}
      transition={{ duration: calm ? 0.2 : 0.9, delay: calm ? 0 : delay, ease: EASE }}
    >
      {children}
    </Comp>
  );
}

/* ---------------- Staggered words ---------------- */
export function StaggerText({ text, className, delay = 0, as = 'span' }: { text: string; className?: string; delay?: number; as?: 'span' | 'h1' | 'h2' | 'p' }) {
  const calm = useCalmMotion();
  const words = text.split(' ');
  const Comp = motion[as];
  return (
    <Comp className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} className="stagger-word" aria-hidden="true">
          <motion.span
            initial={calm ? { opacity: 0 } : { y: '110%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: calm ? 0.2 : 1, delay: calm ? 0 : delay + i * 0.06, ease: EASE }}
          >
            {w}
          </motion.span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </Comp>
  );
}

/* ---------------- Animated number ---------------- */
export function AnimatedNumber({ value, suffix = '', decimals = 0, className }: { value: number; suffix?: string; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-10%' });
  const calm = useCalmMotion();
  const prev = useRef(0);
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (calm) {
      setDisplay(value);
      prev.current = value;
      return;
    }
    const controls = animate(prev.current, value, {
      duration: 1.4,
      ease: EASE,
      onUpdate: (v) => setDisplay(v),
    });
    prev.current = value;
    return () => controls.stop();
  }, [inView, value, calm]);
  return (
    <span ref={ref} className={cx('tabular', className)}>
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/* ---------------- Modal ---------------- */
export function Modal({
  open,
  onClose,
  children,
  label,
  wide,
  dark,
  hideClose,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label: string;
  wide?: boolean;
  dark?: boolean;
  hideClose?: boolean;
}) {
  const calm = useCalmMotion();
  const ref = useRef<HTMLDivElement>(null);
  const t = useT();

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => ref.current?.querySelector<HTMLElement>('[data-autofocus], button')?.focus(), 60);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className={cx('modal', wide && 'modal--wide', dark && 'modal--dark on-dark')}
            initial={calm ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={calm ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: calm ? 0.15 : 0.5, ease: EASE }}
          >
            {!hideClose && (
              <button className={cx('icon-btn modal__close', dark && 'icon-btn--dark')} onClick={onClose} aria-label={t('Close')}>
                <X />
              </button>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ---------------- Switch ---------------- */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

/* ---------------- Segmented ---------------- */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  id,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  label: string;
  id: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Progress ring ---------------- */
export function Ring({ value, size = 120, stroke = 8, track = 'rgba(16,27,25,.08)', children, gradientId }: { value: number; size?: number; stroke?: number; track?: string; children?: ReactNode; gradientId: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const calm = useCalmMotion();
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#B8F3D2" />
            <stop offset="100%" stopColor="#D5FF78" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: calm ? 0 : 1.2, ease: EASE }}
        />
      </svg>
      <div className="ring__inner">{children}</div>
    </div>
  );
}
