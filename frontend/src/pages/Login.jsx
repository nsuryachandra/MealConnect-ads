import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { EASE_CLAY, SPRING_SNAPPY } from '../components/Motion';
import { Field, PasswordInput } from '../components/ui';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password to continue.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      const from = location.state && location.state.from ? location.state.from.pathname : '/app/overview';
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-card">
      <h1 className="auth-title">Welcome back</h1>
      <p className="auth-sub">
        New to MealConnect? <Link to="/register">Create an account</Link>
      </p>

      <AnimatePresence>
        {error && (
          <motion.div
            className="alert alert-error"
            style={{ marginBottom: 16 }}
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_CLAY }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="auth-body">
        <form className="auth-form" onSubmit={onSubmit} noValidate>
          <Field label="Email address">
            <input
              className="input"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@organisation.org"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Password">
            <PasswordInput
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="Your password"
            />
          </Field>
          <motion.button
            className="btn btn-primary btn-lg"
            type="submit"
            disabled={submitting}
            style={{ marginTop: 6 }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            transition={SPRING_SNAPPY}
          >
            {submitting ? (
              <>
                <span className="btn-spinner" /> Signing in…
              </>
            ) : (
              <>
                Sign in
                <ArrowRight size={17} />
              </>
            )}
          </motion.button>
        </form>

        <div className="auth-trust">
          <ShieldCheck size={14} />
          <span>Your account is protected with hashed passwords and private sessions.</span>
        </div>
      </div>

      <div className="auth-switch">
        Prefer to start fresh? <Link to="/register">Join MealConnect</Link>
      </div>
    </div>
  );
}
