import { useEffect, useRef, useState } from 'react';
import {
  LayoutGroup,
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

export const EASE_CLAY = [0.22, 1, 0.36, 1];

export const SPRING_SNAPPY = {
  type: 'spring',
  stiffness: 460,
  damping: 34,
  mass: 0.75,
};

export const SPRING_TACTILE = {
  type: 'spring',
  stiffness: 360,
  damping: 28,
  mass: 0.85,
};

export const SPRING_SOFT = {
  type: 'spring',
  stiffness: 220,
  damping: 26,
  mass: 1,
};

/**
 * Animated route wrapper for smooth page transitions inside AppShell.
 */
export function PageTransition({ children, className = '', ...rest }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={SPRING_TACTILE}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

const staggerContainer = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

const staggerItem = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: EASE_CLAY },
  },
};

export function StaggerGroup({ children, className = '', style, ...rest }) {
  return (
    <motion.div
      className={className}
      style={style}
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '', style, ...rest }) {
  return (
    <motion.div className={className} style={style} variants={staggerItem} {...rest}>
      {children}
    </motion.div>
  );
}

/**
 * SVG path-length animated checkmark for optimistic confirmations and checklists.
 */
export function AnimatedCheck({ size = 16, color = 'currentColor', strokeWidth = 2.6 }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <motion.path
        d="M5 13l4 4L19 7"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.28, ease: EASE_CLAY }}
      />
    </motion.svg>
  );
}

/**
 * Pure Framer Motion ambient float for authenticated hero illustrations.
 */
export function FloatingArt({ children, className = '', style }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      initial={reduced ? false : { opacity: 0, y: 12, scale: 0.96 }}
      animate={
        reduced
          ? { opacity: 1 }
          : { opacity: 1, y: [0, -6, 0], scale: 1 }
      }
      transition={{
        opacity: { duration: 0.45, ease: EASE_CLAY },
        scale: { duration: 0.45, ease: EASE_CLAY },
        y: { duration: 4.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * 3D perspective tilt + cursor specular spotlight card for hero/spotlight moments only.
 */
export function SpotlightTiltCard({
  children,
  className = '',
  style,
  glowColor = 'rgba(209, 250, 229, 0.16)',
  maxTilt = 2.8,
  cardRef,
  ...rest
}) {
  const internalRef = useRef(null);
  const ref = cardRef || internalRef;
  const reduced = useReducedMotion();

  const rawX = useMotionValue(-300);
  const rawY = useMotionValue(-300);
  const rawRotX = useMotionValue(0);
  const rawRotY = useMotionValue(0);
  const rawActive = useMotionValue(0);

  const sx = useSpring(rawX, SPRING_SOFT);
  const sy = useSpring(rawY, SPRING_SOFT);
  const rotateX = useSpring(rawRotX, SPRING_SOFT);
  const rotateY = useSpring(rawRotY, SPRING_SOFT);
  const glareOpacity = useSpring(rawActive, SPRING_TACTILE);

  const glareBg = useMotionTemplate`radial-gradient(380px circle at ${sx}px ${sy}px, ${glowColor}, transparent 72%)`;

  const onMouseMove = (event) => {
    if (reduced || !ref.current) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const nx = (px / rect.width - 0.5) * 2;
    const ny = (py / rect.height - 0.5) * 2;

    rawX.set(px);
    rawY.set(py);
    rawRotX.set(-ny * maxTilt);
    rawRotY.set(nx * maxTilt);
    rawActive.set(1);
  };

  const onMouseLeave = () => {
    rawRotX.set(0);
    rawRotY.set(0);
    rawActive.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className={`spotlight-card ${className}`}
      style={{
        transformPerspective: 1100,
        rotateX: reduced ? 0 : rotateX,
        rotateY: reduced ? 0 : rotateY,
        transformStyle: 'preserve-3d',
        ...style,
      }}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      {...rest}
    >
      <motion.span
        aria-hidden="true"
        className="spotlight-glare"
        style={{
          background: glareBg,
          opacity: reduced ? 0 : glareOpacity,
        }}
      />
      {children}
    </motion.div>
  );
}

/**
 * Magnetic cursor-pull CTA wrapper strictly for hero and primary spotlight actions.
 */
export function MagneticButton({ children, className = '', style, strength = 6 }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, SPRING_TACTILE);
  const y = useSpring(rawY, SPRING_TACTILE);

  const onMouseMove = (event) => {
    if (reduced || !ref.current) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    rawX.set(nx * strength * 2);
    rawY.set(ny * strength * 2);
  };

  const onMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className={`magnetic-wrap ${className}`}
      style={{ display: 'inline-block', x, y, ...style }}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      whileTap={{ scale: 0.97 }}
      transition={SPRING_SNAPPY}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scroll-linked vertical parallax wrapper driven by Motion useScroll + useTransform.
 */
export function ScrollParallax({ children, offset = 24, className = '', style }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rawY = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  const y = useSpring(rawY, SPRING_SOFT);

  return (
    <motion.div ref={ref} className={className} style={{ y: reduced ? 0 : y, ...style }}>
      {children}
    </motion.div>
  );
}

/**
 * Smooth numeric count-up powered by Motion.
 */
export function CountUp({ value, formatter = (n) => Math.round(n).toLocaleString(), fallback = '—' }) {
  const numeric = typeof value === 'number' && !Number.isNaN(value) ? value : null;
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState(numeric === null ? fallback : formatter(0));

  useEffect(() => {
    if (numeric === null) {
      setDisplay(fallback);
      return undefined;
    }
    const controls = animate(mv, numeric, {
      duration: 0.95,
      ease: EASE_CLAY,
      onUpdate: (latest) => setDisplay(formatter(latest)),
    });
    return () => controls.stop();
  }, [numeric, fallback, formatter, mv]);

  return <>{display}</>;
}

/**
 * Isolated LayoutGroup tab chips powered by Motion layoutId.
 */
export function ChipTabs({
  items,
  value,
  onChange,
  layoutId = 'chip-active-pill',
  ariaLabel,
  className = 'chip-row',
}) {
  return (
    <LayoutGroup id={layoutId}>
      <div className={className} role="tablist" aria-label={ariaLabel}>
        {items.map((item) => {
          const active = value === item.value;
          return (
            <motion.button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`chip chip-gliding ${active ? 'active' : ''}`}
              onClick={() => onChange(item.value)}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
                  className="chip-active-bg"
                  transition={SPRING_SNAPPY}
                />
              )}
              <span className="chip-inner">
                {item.icon}
                <span>{item.label}</span>
                {item.count !== undefined && <span className="chip-count">{item.count}</span>}
              </span>
            </motion.button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

/**
 * Fixed hairline scroll progress bar for Landing page.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 2.5,
        transformOrigin: '0% 50%',
        scaleX,
        background: 'linear-gradient(90deg, var(--forest), var(--botanical-soft))',
        zIndex: 500,
        pointerEvents: 'none',
      }}
    />
  );
}
