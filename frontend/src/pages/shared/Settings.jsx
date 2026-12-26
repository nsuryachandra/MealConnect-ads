import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BadgeCheck,
  CalendarDays,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { PROVIDER_TYPES, fmtDate, providerTypeLabel } from '../../lib/format';
import { AnimatedCheck, SPRING_SNAPPY } from '../../components/Motion';
import { Avatar, Field, PageHead, PasswordInput, Select } from '../../components/ui';

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const { success, error: toastError } = useToast();
  const navigate = useNavigate();
  const isProvider = user.role === 'provider';

  const [profile, setProfile] = useState({
    orgName: user.orgName || '',
    contactPerson: user.contactPerson || '',
    email: user.email || '',
    phone: user.phone || '',
    address: user.address || '',
    providerType: user.providerType || 'restaurant',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const updateProfile = (key, value) => {
    setProfile((current) => ({ ...current, [key]: value }));
    setProfileErrors((current) => ({ ...current, [key]: undefined }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    const errors = {};
    if (profile.orgName.trim().length < 2) errors.orgName = 'Organisation name is required.';
    if (profile.contactPerson.trim().length < 2) errors.contactPerson = 'Contact person is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) errors.email = 'Enter a valid email.';
    if (profile.phone.trim().length < 6) errors.phone = 'Enter a reachable phone number.';
    setProfileErrors(errors);
    if (Object.keys(errors).length) return;

    setSavingProfile(true);
    try {
      const data = await api.put('/account', {
        orgName: profile.orgName.trim(),
        contactPerson: profile.contactPerson.trim(),
        email: profile.email.trim(),
        phone: profile.phone.trim(),
        address: profile.address.trim(),
        providerType: isProvider ? profile.providerType : undefined,
      });
      setUser(data.user);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 1600);
      success('Organisation details updated.');
      window.dispatchEvent(new Event('mc:refresh'));
    } catch (err) {
      toastError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordError('');
    if (!passwords.current) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (passwords.next.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (passwords.next !== passwords.confirm) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await api.post('/account/change-password', {
        currentPassword: passwords.current,
        newPassword: passwords.next,
      });
      success('Your password has been updated.');
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 1600);
      setPasswords({ current: '', next: '', confirm: '' });
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div>
      <PageHead
        title="Settings"
        sub="Keep your organisation details accurate so the right people can reach you at the right moment."
      />

      <div className="settings-grid">
        <form className="settings-card card" onSubmit={saveProfile} noValidate>
          <div className="settings-card-head">
            <h2>Organisation profile</h2>
            <p>These details appear on your listings and handover records.</p>
          </div>

          <div className="stack" style={{ '--stack-gap': 14 }}>
            <Field label="Organisation name" error={profileErrors.orgName}>
              <input
                className={`input ${profileErrors.orgName ? 'invalid' : ''}`}
                value={profile.orgName}
                onChange={(event) => updateProfile('orgName', event.target.value)}
              />
            </Field>

            {isProvider && (
              <Field label="Provider type">
                <Select
                  value={profile.providerType}
                  options={PROVIDER_TYPES}
                  onChange={(value) => updateProfile('providerType', value)}
                  ariaLabel="Provider type"
                />
              </Field>
            )}

            <div className="form-grid">
              <Field label="Contact person" error={profileErrors.contactPerson}>
                <input
                  className={`input ${profileErrors.contactPerson ? 'invalid' : ''}`}
                  value={profile.contactPerson}
                  onChange={(event) => updateProfile('contactPerson', event.target.value)}
                />
              </Field>
              <Field label="Phone" error={profileErrors.phone}>
                <input
                  className={`input ${profileErrors.phone ? 'invalid' : ''}`}
                  value={profile.phone}
                  onChange={(event) => updateProfile('phone', event.target.value)}
                />
              </Field>
            </div>

            <Field label="Email" error={profileErrors.email}>
              <input
                className={`input ${profileErrors.email ? 'invalid' : ''}`}
                type="email"
                value={profile.email}
                onChange={(event) => updateProfile('email', event.target.value)}
              />
            </Field>

            <Field label="Address" hint="Used for pickup details and locality matching.">
              <textarea
                className="textarea"
                value={profile.address}
                onChange={(event) => updateProfile('address', event.target.value)}
                maxLength={300}
              />
            </Field>

            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" type="submit" disabled={savingProfile}>
                <AnimatePresence mode="wait" initial={false}>
                  {savingProfile ? (
                    <motion.span key="saving" className="row" style={{ gap: 8 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SPRING_SNAPPY}>
                      <span className="btn-spinner" /> Saving…
                    </motion.span>
                  ) : profileSaved ? (
                    <motion.span key="saved" className="row" style={{ gap: 7 }} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={SPRING_SNAPPY}>
                      <AnimatedCheck size={16} strokeWidth={2.4} /> Saved
                    </motion.span>
                  ) : (
                    <motion.span key="idle" className="row" style={{ gap: 7 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SPRING_SNAPPY}>
                      <Save size={16} /> Save changes
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          </div>
        </form>

        <div className="settings-stack">
          <div className="identity-card card">
            <Avatar name={user.orgName} peach={!isProvider} lg />
            <div className="identity-name">{user.orgName}</div>
            <div className="identity-role">
              <BadgeCheck size={13} style={{ verticalAlign: '-2px', marginRight: 4, color: 'var(--botanical)' }} />
              {isProvider ? `Food provider · ${providerTypeLabel(user.providerType)}` : 'Community NGO'}
            </div>
            <div className="identity-meta">
              <div className="identity-meta-row">
                <Mail size={13} /> Email <span>{user.email}</span>
              </div>
              <div className="identity-meta-row">
                <Phone size={13} /> Phone <span className="mono-code">{user.phone || '—'}</span>
              </div>
              <div className="identity-meta-row">
                <MapPin size={13} /> Address <span>{user.address || '—'}</span>
              </div>
              <div className="identity-meta-row">
                <CalendarDays size={13} /> Member since <span className="mono-code">{fmtDate(user.createdAt)}</span>
              </div>
            </div>
          </div>

          <form className="settings-card card" onSubmit={changePassword} noValidate>
            <div className="settings-card-head">
              <h2>
                <KeyRound size={16} style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--botanical)' }} />
                Password
              </h2>
              <p>Choose something long, unique and easy for you to remember.</p>
            </div>

            {passwordError && (
              <div className="alert alert-error" style={{ marginBottom: 14 }}>
                {passwordError}
              </div>
            )}

            <div className="stack" style={{ '--stack-gap': 12 }}>
              <Field label="Current password">
                <PasswordInput
                  value={passwords.current}
                  onChange={(event) => setPasswords((p) => ({ ...p, current: event.target.value }))}
                  autoComplete="current-password"
                />
              </Field>
              <Field label="New password" hint="At least 8 characters.">
                <PasswordInput
                  value={passwords.next}
                  onChange={(event) => setPasswords((p) => ({ ...p, next: event.target.value }))}
                  autoComplete="new-password"
                />
              </Field>
              <Field label="Confirm new password">
                <PasswordInput
                  value={passwords.confirm}
                  onChange={(event) => setPasswords((p) => ({ ...p, confirm: event.target.value }))}
                  autoComplete="new-password"
                />
              </Field>
              <button className="btn btn-secondary" type="submit" disabled={savingPassword}>
                {savingPassword ? (
                  <>
                    <span className="btn-spinner" /> Updating…
                  </>
                ) : passwordSaved ? (
                  <>
                    <AnimatedCheck size={16} strokeWidth={2.4} style={{ color: 'var(--botanical)' }} /> Updated
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} /> Update password
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="signout-card card">
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '.9rem' }}>Sign out of this device</div>
              <div className="tiny muted">Your data stays safe and your listings remain live.</div>
            </div>
            <button className="btn btn-outline-danger btn-sm" onClick={signOut}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
