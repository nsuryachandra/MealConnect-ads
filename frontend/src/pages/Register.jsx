import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { AlertCircle, ArrowLeft, ArrowRight, CookingPot, HandHeart, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PROVIDER_TYPES } from '../lib/format';
import { AnimatedCheck, EASE_CLAY, SPRING_SNAPPY, SPRING_TACTILE } from '../components/Motion';
import { Field, PasswordInput, Select } from '../components/ui';

const stepVariants = {
  enter: (direction) => ({
    opacity: 0,
    x: direction > 0 ? 26 : -26,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.28, ease: EASE_CLAY },
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction > 0 ? -22 : 22,
    transition: { duration: 0.2, ease: EASE_CLAY },
  }),
};

function roleArt(role) {
  return role === 'provider' ? <CookingPot size={30} style={{ color: 'var(--forest)' }} /> : <HandHeart size={30} style={{ color: '#8C5314' }} />;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [form, setForm] = useState({
    role: 'provider',
    orgName: '',
    providerType: 'restaurant',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    confirm: '',
    terms: false,
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validateStepOne = () => {
    const next = {};
    if (form.orgName.trim().length < 2) next.orgName = 'Tell us the name of your organisation.';
    if (form.contactPerson.trim().length < 2) next.contactPerson = 'Who should we address? Enter a contact person.';
    if (form.role === 'provider' && !form.providerType) next.providerType = 'Choose the type of provider.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validateStepTwo = () => {
    const next = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.phone.trim().length < 6) next.phone = 'Enter a reachable phone number.';
    if (form.address.trim().length < 5) next.address = 'Add the address your organisation works from.';
    if (form.password.length < 8) next.password = 'Use at least 8 characters.';
    if (form.confirm !== form.password) next.confirm = 'The passwords do not match.';
    if (!form.terms) next.terms = 'Please agree to the community guidelines.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const nextStep = () => {
    setError('');
    if (validateStepOne()) {
      setDirection(1);
      setStep(1);
    }
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (step === 0) {
      nextStep();
      return;
    }
    if (!validateStepTwo()) return;
    setSubmitting(true);
    try {
      await register({
        role: form.role,
        orgName: form.orgName.trim(),
        providerType: form.role === 'provider' ? form.providerType : '',
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        password: form.password,
      });
      navigate('/app/overview', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-card wide">
      <h1 className="auth-title">Join the table</h1>
      <p className="auth-sub">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>

      <div className="step-track" aria-hidden="true">
        <div className="step-pill">
          <motion.span
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 0.45, ease: EASE_CLAY }}
          />
        </div>
        <div className="step-pill">
          <motion.span
            initial={false}
            animate={{ width: step === 0 ? '0%' : '100%' }}
            transition={{ duration: 0.42, ease: EASE_CLAY }}
          />
        </div>
      </div>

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

      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <AnimatePresence mode="wait" custom={direction}>
          {step === 0 ? (
            <motion.div
              key="register-step-0"
              className="auth-form"
              custom={direction}
              variants={stepVariants}
              initial="enter"
              animate="center"
              exit="exit"
            >
              <div>
                <span className="field-label" style={{ display: 'block', marginBottom: 8 }}>
                  How will you use MealConnect?
                </span>
                <LayoutGroup id="register-role">
                  <div className="role-pick" role="radiogroup" aria-label="Account role">
                    <motion.button
                      type="button"
                      role="radio"
                      aria-checked={form.role === 'provider'}
                      className={`role-card ${form.role === 'provider' ? 'active' : ''}`}
                      onClick={() => update('role', 'provider')}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      transition={SPRING_SNAPPY}
                    >
                      {form.role === 'provider' && (
                        <motion.span
                          layoutId="register-role-ring"
                          className="role-active-outline"
                          transition={SPRING_TACTILE}
                          aria-hidden="true"
                        />
                      )}
                      <span className="role-card-top">
                        <span className="role-art">{roleArt('provider')}</span>
                        {form.role === 'provider' && (
                          <span className="role-check-badge">
                            <AnimatedCheck size={14} strokeWidth={2.4} />
                          </span>
                        )}
                      </span>
                      <span className="role-title">Food provider</span>
                      <span className="role-desc">
                        Restaurants, bakeries, hotels and kitchens with surplus food to share.
                      </span>
                    </motion.button>
                    <motion.button
                      type="button"
                      role="radio"
                      aria-checked={form.role === 'ngo'}
                      className={`role-card ${form.role === 'ngo' ? 'active' : ''}`}
                      onClick={() => update('role', 'ngo')}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      transition={SPRING_SNAPPY}
                    >
                      {form.role === 'ngo' && (
                        <motion.span
                          layoutId="register-role-ring"
                          className="role-active-outline"
                          transition={SPRING_TACTILE}
                          aria-hidden="true"
                        />
                      )}
                      <span className="role-card-top">
                        <span className="role-art">{roleArt('ngo')}</span>
                        {form.role === 'ngo' && (
                          <span className="role-check-badge">
                            <AnimatedCheck size={14} strokeWidth={2.4} />
                          </span>
                        )}
                      </span>
                      <span className="role-title">NGO / community kitchen</span>
                      <span className="role-desc">
                        Organisations that collect food and turn it into meals for people.
                      </span>
                    </motion.button>
                  </div>
                </LayoutGroup>
              </div>

              <Field label="Organisation name" error={errors.orgName}>
                <input
                  className={`input ${errors.orgName ? 'invalid' : ''}`}
                  value={form.orgName}
                  onChange={(event) => update('orgName', event.target.value)}
                  placeholder={form.role === 'provider' ? 'e.g. Green Leaf Kitchen' : 'e.g. Hope Bridge Trust'}
                />
              </Field>

              <div className={form.role === 'provider' ? 'form-grid' : undefined}>
                {form.role === 'provider' && (
                  <Field label="Type of provider" error={errors.providerType}>
                    <Select
                      value={form.providerType}
                      options={PROVIDER_TYPES}
                      onChange={(value) => update('providerType', value)}
                      invalid={Boolean(errors.providerType)}
                      ariaLabel="Type of provider"
                    />
                  </Field>
                )}

                <Field label="Contact person" error={errors.contactPerson}>
                  <input
                    className={`input ${errors.contactPerson ? 'invalid' : ''}`}
                    value={form.contactPerson}
                    onChange={(event) => update('contactPerson', event.target.value)}
                    placeholder="Full name of the person we should reach"
                  />
                </Field>
              </div>

              <motion.button
                className="btn btn-primary btn-lg"
                type="button"
                onClick={nextStep}
                style={{ marginTop: 6 }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={SPRING_SNAPPY}
              >
                Continue
                <ArrowRight size={17} />
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="register-step-1"
              className="auth-form"
              custom={direction}
              variants={stepVariants}
              initial="enter"
              animate="center"
              exit="exit"
            >
              <div className="row" style={{ gap: 8, color: 'var(--muted)', fontSize: '.82rem' }}>
                <MapPin size={14} style={{ color: 'var(--botanical)' }} />
                {form.orgName || 'Your organisation'} · {form.role === 'provider' ? 'Food provider' : 'Community NGO'}
              </div>

              <Field label="Email address" error={errors.email}>
                <input
                  className={`input ${errors.email ? 'invalid' : ''}`}
                  type="email"
                  value={form.email}
                  onChange={(event) => update('email', event.target.value)}
                  placeholder="you@organisation.org"
                />
              </Field>

              <div className="form-grid">
                <Field label="Phone" error={errors.phone}>
                  <input
                    className={`input ${errors.phone ? 'invalid' : ''}`}
                    value={form.phone}
                    onChange={(event) => update('phone', event.target.value)}
                    placeholder="Contact number"
                  />
                </Field>
                <Field label="City / area" error={errors.address} hint="Shown on pickup details.">
                  <input
                    className={`input ${errors.address ? 'invalid' : ''}`}
                    value={form.address}
                    onChange={(event) => update('address', event.target.value)}
                    placeholder="Street, area, city"
                  />
                </Field>
              </div>

              <div className="form-grid">
                <Field label="Password" error={errors.password} hint="At least 8 characters.">
                  <PasswordInput
                    value={form.password}
                    onChange={(event) => update('password', event.target.value)}
                    autoComplete="new-password"
                    placeholder="Create a password"
                  />
                </Field>
                <Field label="Confirm password" error={errors.confirm}>
                  <PasswordInput
                    value={form.confirm}
                    onChange={(event) => update('confirm', event.target.value)}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                  />
                </Field>
              </div>

              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={form.terms}
                  onChange={(event) => update('terms', event.target.checked)}
                />
                <span>
                  I agree to share and collect food responsibly, follow local food-safety rules, and treat
                  every community member with dignity.
                </span>
              </label>
              {errors.terms && (
                <span className="field-error">
                  <AlertCircle size={12} /> {errors.terms}
                </span>
              )}

              <div className="row" style={{ gap: 10, marginTop: 4 }}>
                <motion.button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => {
                    setDirection(-1);
                    setStep(0);
                  }}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  transition={SPRING_SNAPPY}
                >
                  <ArrowLeft size={16} />
                  Back
                </motion.button>
                <motion.button
                  className="btn btn-primary btn-lg"
                  type="submit"
                  disabled={submitting}
                  style={{ flex: 1 }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  transition={SPRING_SNAPPY}
                >
                  {submitting ? (
                    <>
                      <span className="btn-spinner" /> Creating account…
                    </>
                  ) : (
                    <>
                      Create account
                      <ArrowRight size={17} />
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      <div className="auth-switch">
        Every account is reviewed against our shared guidelines to keep the network safe.
      </div>
    </div>
  );
}
