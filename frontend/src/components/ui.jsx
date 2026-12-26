import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedCheck, EASE_CLAY, SPRING_SNAPPY, SPRING_TACTILE } from './Motion';
import {
  AlertCircle,
  Apple,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cookie,
  CookingPot,
  Croissant,
  Eye,
  EyeOff,
  Leaf,
  Minus,
  Package,
  Plus,
  RefreshCw,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { EmptyArt } from './Art';

export function Modal({ title, subtitle, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return createPortal(
    <motion.div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <motion.div
        className={`modal ${wide ? 'modal-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_TACTILE}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <X size={17} />
        </button>
        {title && <h2>{title}</h2>}
        {subtitle && <p className="modal-sub">{subtitle}</p>}
        {children}
      </motion.div>
    </motion.div>,
    document.body
  );
}

const STATUS_STYLES = {
  available: ['badge-available', 'Available'],
  expiring: ['badge-expiring', 'Expiring soon'],
  fully_reserved: ['badge-reserved', 'Fully reserved'],
  exhausted: ['badge-completed', 'Fully claimed'],
  completed: ['badge-completed', 'Completed'],
  expired: ['badge-expired', 'Expired'],
  cancelled: ['badge-cancelled', 'Cancelled'],
  pending: ['badge-pending', 'Awaiting decision'],
  accepted: ['badge-accepted', 'Accepted'],
  partially_accepted: ['badge-partial', 'Partly accepted'],
  rejected: ['badge-rejected', 'Declined'],
};

export function StatusBadge({ status, label }) {
  const [cls, text] = STATUS_STYLES[status] || ['badge', status || 'Unknown'];
  return <span className={`badge ${cls}`}>{label || text}</span>;
}

export function UrgencyBadge({ urgency }) {
  const labels = { critical: 'Critical', high: 'High', normal: 'Normal' };
  const Icon = urgency === 'critical' ? AlertCircle : urgency === 'high' ? Clock : Leaf;
  return (
    <span className={`urgency urgency-${urgency || 'normal'}`}>
      <Icon size={12} />
      {labels[urgency] || 'Normal'}
    </span>
  );
}

export function Countdown({ deadlineAt }) {
  const seconds = deadlineAt - Math.floor(Date.now() / 1000);
  let text;
  let tone = '';
  if (seconds <= 0) {
    text = 'Deadline passed';
    tone = 'stale';
  } else if (seconds < 3600) {
    text = `${Math.max(1, Math.floor(seconds / 60))} min left`;
    tone = 'danger';
  } else if (seconds < 3 * 3600) {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    text = `${hours}h ${mins}m left`;
    tone = 'warning';
  } else {
    text = `${Math.round(seconds / 3600)}h left`;
  }
  return (
    <span className={`countdown ${tone}`}>
      <Clock size={13} />
      {text}
    </span>
  );
}

export function Field({ label, hint, error, children, className = '', ...rest }) {
  return (
    <div className={`field ${className}`} {...rest}>
      {label && <label>{label}</label>}
      {children}
      <AnimatePresence mode="wait">
        {error ? (
          <motion.span
            key="field-error"
            className="field-error"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_CLAY }}
          >
            <AlertCircle size={12} /> {error}
          </motion.span>
        ) : (
          hint && (
            <span key="field-hint" className="hint">
              {hint}
            </span>
          )
        )}
      </AnimatePresence>
    </div>
  );
}

export function PasswordInput({ value, onChange, placeholder = 'Enter your password', ...rest }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-wrap">
      <input
        className="input"
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        {...rest}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        tabIndex={-1}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

/**
 * Custom styled Select with viewport-aware flip positioning so options never clip off-screen.
 */
export function Select({
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  invalid = false,
  className = '',
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [coords, setCoords] = useState({
    top: 0,
    bottom: 'auto',
    left: 0,
    width: 200,
    maxHeight: 240,
    placement: 'bottom',
  });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const normalized = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'object' && opt !== null
          ? { value: String(opt.value), label: String(opt.label) }
          : { value: String(opt), label: String(opt) }
      ),
    [options]
  );

  const selectedIndex = normalized.findIndex((opt) => opt.value === String(value ?? ''));
  const selectedOption = selectedIndex >= 0 ? normalized[selectedIndex] : null;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    const gap = 6;
    const spaceBelow = Math.max(0, window.innerHeight - rect.bottom - pad - gap);
    const spaceAbove = Math.max(0, rect.top - pad - gap);
    const estimatedHeight = Math.min(normalized.length * 38 + 14, 260);
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(260, openUp ? spaceAbove : spaceBelow));
    const width = Math.max(rect.width, 160);
    const maxLeft = Math.max(pad, window.innerWidth - width - pad);
    const left = Math.min(Math.max(pad, rect.left), maxLeft);

    setCoords({
      top: openUp ? 'auto' : rect.bottom + gap,
      bottom: openUp ? window.innerHeight - rect.top + gap : 'auto',
      left,
      width,
      maxHeight,
      placement: openUp ? 'top' : 'bottom',
    });
  }, [normalized.length]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    setHighlighted(selectedIndex >= 0 ? selectedIndex : 0);

    const onOutside = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, selectedIndex, updatePosition]);

  useEffect(() => {
    if (!open || highlighted < 0) return;
    menuRef.current?.children[highlighted]?.scrollIntoView({ block: 'nearest' });
  }, [open, highlighted]);

  const choose = (opt) => {
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onKeyDown = (event) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlighted((idx) => (idx + 1) % Math.max(1, normalized.length));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlighted((idx) => (idx - 1 + normalized.length) % Math.max(1, normalized.length));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (highlighted >= 0 && normalized[highlighted]) {
        choose(normalized[highlighted]);
      }
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className={`select-trigger ${open ? 'open' : ''} ${invalid ? 'invalid' : ''} ${className}`}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={onKeyDown}
      >
        <span className={`select-value ${selectedOption ? '' : 'select-placeholder'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={16} className="select-chevron" />
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={menuRef}
              role="listbox"
              className="select-menu"
              style={{
                top: coords.top,
                bottom: coords.bottom,
                left: coords.left,
                width: coords.width,
                maxHeight: coords.maxHeight,
              }}
              initial={{
                opacity: 0,
                y: coords.placement === 'top' ? 6 : -6,
                scale: 0.97,
              }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: coords.placement === 'top' ? 4 : -4,
                scale: 0.98,
              }}
              transition={SPRING_SNAPPY}
            >
              {normalized.map((opt, index) => {
                const isSelected = opt.value === String(value ?? '');
                const isHighlighted = index === highlighted;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`select-option ${isSelected ? 'selected' : ''} ${isHighlighted ? 'highlighted' : ''}`}
                    onMouseEnter={() => setHighlighted(index)}
                    onClick={() => choose(opt)}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <Check size={15} className="select-option-check" />}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

export function QuantityStepper({ value, onChange, min = 1, max = 9999, step = 5 }) {
  const clamp = (n) => Math.max(min, Math.min(max, n));
  return (
    <div className="quantity-stepper">
      <motion.button
        type="button"
        onClick={() => onChange(clamp(Number(value) - 1))}
        aria-label="Decrease"
        whileTap={{ scale: 0.86 }}
        transition={SPRING_SNAPPY}
      >
        <Minus size={15} />
      </motion.button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(event) => {
          const next = Number(event.target.value);
          onChange(Number.isNaN(next) ? min : next);
        }}
        onBlur={(event) => onChange(clamp(Number(event.target.value) || min))}
      />
      <motion.button
        type="button"
        onClick={() => onChange(clamp(Number(value) + 1))}
        aria-label="Increase"
        whileTap={{ scale: 0.86 }}
        transition={SPRING_SNAPPY}
      >
        <Plus size={15} />
      </motion.button>
      {step > 1 && (
        <motion.button
          type="button"
          onClick={() => onChange(clamp(Number(value) + step))}
          className="tiny"
          style={{ width: 'auto', borderRadius: 999, padding: '0 9px', fontSize: '.72rem', fontWeight: 700 }}
          aria-label={`Add ${step}`}
          whileTap={{ scale: 0.88 }}
          transition={SPRING_SNAPPY}
        >
          +{step}
        </motion.button>
      )}
    </div>
  );
}

export function PageHead({ title, sub, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </div>
  );
}

export function StatCell({ label, value, note, unit, icon }) {
  return (
    <div className="stat-cell">
      <span className="stat-label">
        {icon && <span className="stat-icon-pill">{icon}</span>}
        {label}
      </span>
      <span className="stat-value">
        {value}
        {unit && <span className="unit">{unit}</span>}
      </span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

export function EmptyState({ title, text, action, art = true }) {
  return (
    <div className="empty">
      {art && (
        <div className="empty-art">
          <EmptyArt />
        </div>
      )}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="loading-block">
      <span className="spinner" />
      {label}
    </div>
  );
}

/**
 * Compact Bento error card with retry action for data-heavy views.
 */
export function ErrorState({ title = 'Unable to load this view', message, onRetry }) {
  return (
    <div className="error-bento" role="alert">
      <span className="error-bento-icon">
        <AlertCircle size={18} />
      </span>
      <div className="error-bento-copy">
        <div className="error-bento-title">{title}</div>
        {message && <div className="error-bento-msg">{message}</div>}
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={13} />
          Retry
        </button>
      )}
    </div>
  );
}

/**
 * Exact-height skeleton card to eliminate CLS during data loads.
 */
export function SkeletonCard({ height = 148, lines = 3 }) {
  return (
    <div className="skeleton-card" style={{ minHeight: height }} aria-hidden="true">
      <div className="row" style={{ gap: 12, marginBottom: 14 }}>
        <div className="skeleton" style={{ width: 32, height: 32, borderRadius: 8 }} />
        <div className="skeleton" style={{ width: '44%', height: 14 }} />
      </div>
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="skeleton"
          style={{
            width: idx === lines - 1 ? '62%' : '92%',
            height: idx === 0 ? 22 : 12,
            marginBottom: idx === lines - 1 ? 0 : 10,
          }}
        />
      ))}
    </div>
  );
}

export function SkeletonRow({ height = 74 }) {
  return (
    <div className="skeleton-row" style={{ minHeight: height }} aria-hidden="true">
      <div className="skeleton" style={{ width: 44, height: 44, borderRadius: 10, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="skeleton" style={{ width: '48%', height: 14, marginBottom: 8 }} />
        <div className="skeleton" style={{ width: '72%', height: 11 }} />
      </div>
      <div className="skeleton" style={{ width: 84, height: 28, borderRadius: 8 }} />
    </div>
  );
}

export function SkeletonOverview() {
  return (
    <div aria-busy="true" aria-label="Loading overview">
      <div className="greeting-row">
        <div style={{ flex: 1 }}>
          <div className="skeleton" style={{ width: 260, height: 34, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: '58%', height: 15 }} />
        </div>
        <div className="skeleton" style={{ width: 150, height: 32, borderRadius: 8 }} />
      </div>
      <div className="ov-hero">
        <SkeletonCard height={280} lines={4} />
        <div className="ov-side">
          <SkeletonCard height={132} lines={2} />
          <SkeletonCard height={132} lines={2} />
        </div>
      </div>
      <div className="stat-strip">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} height={116} lines={2} />
        ))}
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6, height = 285 }) {
  return (
    <div className="food-grid" aria-busy="true" aria-label="Loading food listings">
      {Array.from({ length: count }).map((_, idx) => (
        <div className="skeleton-card" key={idx} style={{ minHeight: height, padding: 14 }}>
          <div className="skeleton" style={{ width: '100%', aspectRatio: '16 / 10', borderRadius: 10, marginBottom: 12 }} />
          <div className="skeleton" style={{ width: '45%', height: 12, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: '82%', height: 16, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: '60%', height: 12 }} />
        </div>
      ))}
    </div>
  );
}

export function Avatar({ name, peach = false, lg = false }) {
  const letters = (name || 'MC')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
  return <span className={`avatar ${peach ? 'avatar-peach' : ''} ${lg ? 'avatar-lg' : ''}`}>{letters}</span>;
}

export const CATEGORY_ICONS = {
  cooked: CookingPot,
  bakery: Croissant,
  packaged: Package,
  produce: Apple,
  snacks: Cookie,
  other: UtensilsCrossed,
};

export function CategoryIcon({ category, size = 18 }) {
  const Icon = CATEGORY_ICONS[category] || UtensilsCrossed;
  return <Icon size={size} />;
}

export function FoodImage({ donation, className = '', children }) {
  const src = donation && donation.imagePath ? donation.imagePath : null;
  return (
    <div className={`food-image ${className}`}>
      {src ? (
        <img src={src} alt={donation.foodName || 'Food'} loading="lazy" />
      ) : (
        <div
          className="food-image-fallback"
          style={{
            background:
              'radial-gradient(120% 120% at 20% 10%, #F1F6E7 0%, #E4EDD6 55%, #D8E5C6 100%)',
          }}
        >
          <span style={{ color: 'var(--botanical)', opacity: 0.55 }}>
            <CategoryIcon category={donation ? donation.category : 'other'} size={34} />
          </span>
        </div>
      )}
      {children}
    </div>
  );
}

export function MiniThumb({ donation, size }) {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <span className="mini-thumb" style={style}>
      {donation && donation.imagePath ? (
        <img src={donation.imagePath} alt={donation.foodName || 'Food'} loading="lazy" />
      ) : (
        <span
          style={{
            width: '100%',
            height: '100%',
            display: 'grid',
            placeItems: 'center',
            background: 'linear-gradient(150deg, #EFF5E5, #E0EBD0)',
            color: 'var(--botanical)',
          }}
        >
          <CategoryIcon category={donation ? donation.category : 'other'} size={20} />
        </span>
      )}
    </span>
  );
}

export function CheckItem({ checked, onChange, children }) {
  return (
    <label className="checkbox" style={{ alignItems: 'center' }}>
      <span
        style={{
          position: 'relative',
          width: 19,
          height: 19,
          borderRadius: 6,
          border: `1.5px solid ${checked ? 'var(--forest)' : 'var(--border-strong)'}`,
          background: checked ? 'var(--forest)' : '#fff',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          transition: 'background .15s, border-color .15s',
        }}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0,
            margin: 0,
            cursor: 'pointer',
          }}
        />
        {checked && <AnimatedCheck size={13} color="#fff" strokeWidth={3} />}
      </span>
      <span>{children}</span>
    </label>
  );
}

export function SuccessTick() {
  return <CheckCircle2 size={18} />;
}
