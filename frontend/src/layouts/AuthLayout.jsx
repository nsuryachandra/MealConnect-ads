import { Link, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Leaf, Sparkles } from 'lucide-react';
import { AuthArt } from '../components/Art';
import { Logo } from '../components/Logo';
import { EASE_CLAY, FloatingArt, SPRING_SOFT, SPRING_TACTILE } from '../components/Motion';

export default function AuthLayout() {
  const location = useLocation();

  return (
    <div className="auth-shell">
      <aside className="auth-art">
        <motion.div
          className="auth-brand"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_SOFT}
        >
          <Link to="/" className="row" style={{ gap: 10, textDecoration: 'none' }}>
            <Logo size={36} />
            <span
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: '1.1rem',
                letterSpacing: '-0.03em',
                color: '#F7FAF1',
              }}
            >
              Meal<span style={{ color: 'var(--butter)' }}>Connect</span>
            </span>
          </Link>
          <span className="brand-pill">
            <Sparkles size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Food rescue, beautifully simple
          </span>
        </motion.div>

        <motion.div
          className="art-illustration"
          initial={{ opacity: 0, y: 20, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...SPRING_SOFT, delay: 0.08 }}
        >
          <FloatingArt amplitude={8} duration={5.2}>
            <AuthArt />
          </FloatingArt>
        </motion.div>

        <motion.div
          className="art-stage"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING_SOFT, delay: 0.14 }}
        >
          <div>
            <h2>
              Good food.
              <br />
              Good people.
              <br />
              One <span className="accent">shared table.</span>
            </h2>
            <p className="art-copy">
              MealConnect links kitchens with surplus food to the community organisations
              that need it most, while every portion is still fresh, safe and full of care.
            </p>
          </div>
        </motion.div>

        <motion.div
          className="art-foot"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING_SOFT, delay: 0.2 }}
        >
          <Leaf size={15} />
          <span>Built for providers and NGOs who believe nothing edible should be wasted.</span>
        </motion.div>
      </aside>

      <div className="auth-form-side">
        <div className="auth-mobile-bar">
          <Link to="/" className="row" style={{ gap: 9, textDecoration: 'none' }}>
            <Logo size={30} />
            <span
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: '1rem',
                letterSpacing: '-0.03em',
                color: 'var(--ink)',
              }}
            >
              Meal<span style={{ color: 'var(--botanical)' }}>Connect</span>
            </span>
          </Link>
          <Link to="/" className="auth-mobile-home">
            Back to home
          </Link>
        </div>
        <div className="auth-form-inner">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              className="auth-route-stage"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={SPRING_TACTILE}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
