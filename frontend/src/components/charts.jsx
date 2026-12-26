import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { categoryLabel, fmtNumber, weekLabel } from '../lib/format';
import { EASE_CLAY, SPRING_SNAPPY } from './Motion';

const RING_COLORS = ['#059669', '#047857', '#10B981', '#34D399', '#D97706', '#64748B', '#0F172A'];

export function WeeklyBars({ data = [], valueKey = 'portions', labelKey = 'weekStart', emptyLabel = 'No activity yet' }) {
  const [hovered, setHovered] = useState(null);
  const max = Math.max(1, ...data.map((row) => row[valueKey] || 0));
  const hasValues = data.some((row) => (row[valueKey] || 0) > 0);
  if (!data.length || !hasValues) {
    return (
      <div className="bars-chart" aria-label={emptyLabel}>
        {data.map((row, index) => (
          <div className="bar-col" key={index}>
            <motion.div
              className="bar-fill empty"
              style={{ height: '8%', transformOrigin: 'bottom' }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.45, delay: index * 0.04, ease: EASE_CLAY }}
            />
            <span className="bar-label">{weekLabel(row[labelKey])}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="bars-chart">
      {data.map((row, index) => {
        const value = row[valueKey] || 0;
        const percent = Math.max(4, Math.round((value / max) * 100));
        const isHovered = hovered === index;
        return (
          <div
            className="bar-col"
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ position: 'relative' }}
          >
            <AnimatePresence>
              {isHovered && value > 0 && (
                <motion.span
                  className="bar-tooltip"
                  initial={{ opacity: 0, y: 6, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.9 }}
                  transition={SPRING_SNAPPY}
                >
                  {fmtNumber(value)} portions
                </motion.span>
              )}
            </AnimatePresence>
            <span className="bar-value mono-num">{value ? fmtNumber(value) : ''}</span>
            <motion.div
              className={`bar-fill ${value ? '' : 'empty'}`}
              style={{ height: `${percent * 0.74}%`, transformOrigin: 'bottom' }}
              initial={{ scaleY: 0, opacity: 0.4 }}
              animate={{ scaleY: isHovered ? 1.05 : 1, opacity: 1 }}
              transition={{ duration: 0.45, delay: index * 0.04, ease: EASE_CLAY }}
            />
            <span className="bar-label">{weekLabel(row[labelKey])}</span>
          </div>
        );
      })}
    </div>
  );
}

export function MiniBars({ data = [], valueKey = 'portions' }) {
  const [hovered, setHovered] = useState(null);
  const max = Math.max(1, ...data.map((row) => row[valueKey] || 0));
  return (
    <div className="weekly-chart">
      {data.map((row, index) => {
        const value = row[valueKey] || 0;
        const isLast = index === data.length - 1;
        const isHovered = hovered === index;
        return (
          <div
            className="weekly-bar"
            key={index}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            style={{ position: 'relative' }}
          >
            <AnimatePresence>
              {isHovered && (
                <motion.span
                  className="bar-tooltip"
                  initial={{ opacity: 0, y: 4, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.9 }}
                  transition={SPRING_SNAPPY}
                >
                  {fmtNumber(value)}
                </motion.span>
              )}
            </AnimatePresence>
            <motion.div
              className={`bar ${value ? '' : 'dim'}`}
              style={{ height: `${Math.max(5, Math.round((value / max) * 100))}%`, transformOrigin: 'bottom' }}
              initial={{ scaleY: 0, opacity: 0.5 }}
              animate={{ scaleY: isHovered ? 1.08 : 1, opacity: 1 }}
              transition={{ duration: 0.45, delay: index * 0.045, ease: EASE_CLAY }}
            />
            <span className="bar-label">{weekLabel(row.weekStart)}</span>
            {isLast && <span className="visually-hidden">current week</span>}
          </div>
        );
      })}
    </div>
  );
}

export function CategoryRing({ data = [], centerValue, centerLabel }) {
  const [activeCategory, setActiveCategory] = useState(null);
  const total = data.reduce((sum, row) => sum + (row.portions || 0), 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = data
    .filter((row) => row.portions > 0)
    .map((row, index) => {
      const fraction = row.portions / total;
      const dash = fraction * circumference;
      const segment = {
        ...row,
        color: RING_COLORS[index % RING_COLORS.length],
        dasharray: `${Math.max(dash - 3, 0.5)} ${circumference - Math.max(dash - 3, 0.5)}`,
        dashoffset: -offset,
      };
      offset += dash;
      return segment;
    });

  const activeSegment = activeCategory ? segments.find((s) => s.category === activeCategory) : null;
  const shownValue = activeSegment ? fmtNumber(activeSegment.portions) : centerValue ?? fmtNumber(total);
  const shownLabel = activeSegment ? categoryLabel(activeSegment.category) : centerLabel || 'portions';

  return (
    <div className="donut-wrap">
      <div className="ring-wrap">
        <svg viewBox="0 0 132 132" width="132" height="132" role="img" aria-label="Food shared by category">
          <circle cx="66" cy="66" r={radius} fill="none" stroke="#E8F0EC" strokeWidth="16" />
          <g transform="rotate(-90 66 66)">
            {segments.map((segment, index) => {
              const isFocused = activeCategory === segment.category;
              const isDimmed = activeCategory && !isFocused;
              return (
                <motion.circle
                  key={index}
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeDasharray={segment.dasharray}
                  style={{ cursor: 'pointer' }}
                  initial={{ strokeDashoffset: segment.dashoffset + 36, opacity: 0, strokeWidth: 16 }}
                  animate={{
                    strokeDashoffset: segment.dashoffset,
                    opacity: isDimmed ? 0.38 : 1,
                    strokeWidth: isFocused ? 20 : 16,
                  }}
                  transition={{ duration: 0.45, delay: index * 0.05, ease: EASE_CLAY }}
                  onMouseEnter={() => setActiveCategory(segment.category)}
                  onMouseLeave={() => setActiveCategory(null)}
                >
                  <title>{`${categoryLabel(segment.category)}: ${segment.portions} portions`}</title>
                </motion.circle>
              );
            })}
          </g>
        </svg>
        <div className="ring-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${shownLabel}-${shownValue}`}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
              initial={{ opacity: 0, y: 4, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.94 }}
              transition={{ duration: 0.18, ease: EASE_CLAY }}
            >
              <span className="ring-value">{shownValue}</span>
              <span className="ring-label">{shownLabel}</span>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="donut-legend">
        {data.map((row) => {
          const isFocused = activeCategory === row.category;
          return (
            <motion.div
              className={`donut-legend-row interactive ${isFocused ? 'active' : ''}`}
              key={row.category}
              onMouseEnter={() => row.portions > 0 && setActiveCategory(row.category)}
              onMouseLeave={() => setActiveCategory(null)}
              whileHover={{ x: 2 }}
              transition={SPRING_SNAPPY}
            >
              <span
                className="dot"
                style={{ background: segments.find((s) => s.category === row.category)?.color || '#D9E2DC' }}
              />
              <span>{categoryLabel(row.category)}</span>
              <span className="lg-val">{fmtNumber(row.portions)}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
