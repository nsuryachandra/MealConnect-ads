import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Clock,
  DoorOpen,
  ImagePlus,
  Leaf,
  MapPin,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import {
  CATEGORIES,
  DIETARY,
  STORAGE,
  categoryLabel,
  fmtDateTime,
  fromLocalInput,
  toLocalInput,
} from '../../lib/format';
import { SuccessArt } from '../../components/Art';
import {
  AnimatedCheck,
  FloatingArt,
  MagneticButton,
  SpotlightTiltCard,
  SPRING_SNAPPY,
  SPRING_SOFT,
  SPRING_TACTILE,
  StaggerGroup,
  StaggerItem,
} from '../../components/Motion';
import {
  CategoryIcon,
  Field,
  Modal,
  PageHead,
  QuantityStepper,
  Select,
} from '../../components/ui';

const SPRING_PLAYFUL = {
  type: 'spring',
  stiffness: 480,
  damping: 22,
  mass: 0.72,
};

const MAX_FILE = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const PORTION_PRESETS = [10, 25, 50, 100];

function portionMood(qty) {
  const n = Number(qty) || 0;
  if (n >= 100) return { label: 'Hero kitchen rescue', tone: 'emerald' };
  if (n >= 40) return { label: 'Community feast', tone: 'amber' };
  if (n >= 15) return { label: 'Full shelter service', tone: 'emerald' };
  return { label: 'Cozy table batch', tone: 'slate' };
}

const CATEGORY_THEMES = {
  cooked: {
    color: '#059669',
    soft: '#ECFDF5',
    border: 'rgba(5, 150, 105, 0.28)',
    bg: 'linear-gradient(145deg, #ECFDF5 0%, #F7FBF9 100%)',
  },
  bakery: {
    color: '#D97706',
    soft: '#FFFBEB',
    border: 'rgba(217, 119, 6, 0.28)',
    bg: 'linear-gradient(145deg, #FFFBEB 0%, #FEFCE8 100%)',
  },
  packaged: {
    color: '#4F46E5',
    soft: '#EEF2FF',
    border: 'rgba(79, 70, 229, 0.24)',
    bg: 'linear-gradient(145deg, #EEF2FF 0%, #F8FAFC 100%)',
  },
  produce: {
    color: '#16A34A',
    soft: '#F0FDF4',
    border: 'rgba(22, 163, 74, 0.28)',
    bg: 'linear-gradient(145deg, #F0FDF4 0%, #ECFDF5 100%)',
  },
  snacks: {
    color: '#EA580C',
    soft: '#FFF7ED',
    border: 'rgba(234, 88, 12, 0.26)',
    bg: 'linear-gradient(145deg, #FFF7ED 0%, #FFFBEB 100%)',
  },
  other: {
    color: '#0D9488',
    soft: '#F0FDFA',
    border: 'rgba(13, 148, 136, 0.26)',
    bg: 'linear-gradient(145deg, #F0FDFA 0%, #F8FAFC 100%)',
  },
};

function makeInitial(address) {
  const now = Math.floor(Date.now() / 1000);
  return {
    foodName: '',
    category: 'cooked',
    totalQty: 20,
    prepAt: toLocalInput(now - 900),
    deadlineAt: toLocalInput(now + 4 * 3600),
    pickupAddress: address || '',
    description: '',
    storage: 'Room temperature',
    dietary: 'Vegetarian',
    allergens: '',
    pickupNotes: '',
  };
}

export default function Donate() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [form, setForm] = useState(() => makeInitial(user.address));
  const [activeWindow, setActiveWindow] = useState(4);
  const [imageFile, setImageFile] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);

  useEffect(
    () => () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    },
    [imageUrl]
  );

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const pickImage = (file) => {
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      setErrors((current) => ({ ...current, image: 'Choose a JPG, PNG or WebP photo.' }));
      return;
    }
    if (file.size > MAX_FILE) {
      setErrors((current) => ({ ...current, image: 'Photos must be smaller than 5 MB.' }));
      return;
    }
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageFile(file);
    setImageUrl(URL.createObjectURL(file));
    setErrors((current) => ({ ...current, image: undefined }));
  };

  const removeImage = (event) => {
    if (event) event.stopPropagation();
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageFile(null);
    setImageUrl('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const validate = () => {
    const next = {};
    const prep = fromLocalInput(form.prepAt);
    const deadline = fromLocalInput(form.deadlineAt);
    const current = Math.floor(Date.now() / 1000);

    if (form.foodName.trim().length < 2) next.foodName = 'Give this food a clear name.';
    if (!form.category) next.category = 'Choose a category.';
    if (!form.totalQty || Number(form.totalQty) <= 0) next.totalQty = 'Portions must be at least 1.';
    if (!prep) next.prepAt = 'When was this food prepared?';
    else if (prep > current + 300) next.prepAt = 'Preparation time cannot be in the future.';
    if (!deadline) next.deadlineAt = 'Add a collection deadline.';
    else if (deadline <= prep) next.deadlineAt = 'The deadline must be after preparation.';
    else if (deadline <= current) next.deadlineAt = 'The deadline must still be in the future.';
    if (form.pickupAddress.trim().length < 5) next.pickupAddress = 'Where should the NGO collect from?';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const quickDeadline = (hours) => {
    const prep = fromLocalInput(form.prepAt) || Math.floor(Date.now() / 1000);
    setActiveWindow(hours);
    update('deadlineAt', toLocalInput(prep + hours * 3600));
  };

  const reset = () => {
    removeImage();
    setActiveWindow(4);
    setForm(makeInitial(user.address));
    setErrors({});
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) {
      toastError('Check the highlighted fields before publishing.');
      return;
    }
    setSubmitting(true);
    try {
      const body = new FormData();
      body.append('foodName', form.foodName.trim());
      body.append('category', form.category);
      body.append('totalQty', String(form.totalQty));
      body.append('prepAt', String(fromLocalInput(form.prepAt)));
      body.append('deadlineAt', String(fromLocalInput(form.deadlineAt)));
      body.append('pickupAddress', form.pickupAddress.trim());
      body.append('description', form.description.trim());
      body.append('storage', form.storage);
      body.append('dietary', form.dietary.trim());
      body.append('allergens', form.allergens.trim());
      body.append('pickupNotes', form.pickupNotes.trim());
      if (imageFile) body.append('image', imageFile);

      const result = await api.postForm('/donations', body);
      setCreated(result.donation);
      success('Your listing is live. Nearby NGOs can see it now.');
      window.dispatchEvent(new Event('mc:refresh'));
      reset();
    } catch (err) {
      toastError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const theme = CATEGORY_THEMES[form.category] || CATEGORY_THEMES.cooked;
  const prepTs = fromLocalInput(form.prepAt);
  const deadlineTs = fromLocalInput(form.deadlineAt);
  const windowHours = useMemo(() => {
    if (!deadlineTs) return null;
    const now = Math.floor(Date.now() / 1000);
    const diff = deadlineTs - now;
    if (diff <= 0) return 0;
    return Math.max(1, Math.round(diff / 3600));
  }, [deadlineTs]);

  const step1Done = form.foodName.trim().length >= 2 && Boolean(form.category);
  const step2Done = Boolean(form.totalQty > 0 && prepTs && deadlineTs && deadlineTs > prepTs);
  const step3Done = form.pickupAddress.trim().length >= 5;
  const mood = portionMood(form.totalQty);

  const preview = {
    foodName: form.foodName.trim() || 'Your food listing',
    category: form.category,
    providerName: user.orgName,
  };

  return (
    <StaggerGroup>
      <StaggerItem>
        <PageHead
          title="Share surplus food"
          sub="Publish what is ready in your kitchen. Nearby community organisations will see it instantly, with a deadline they can plan around."
          actions={
            <Link to="/app/donations" className="btn btn-secondary">
              My donations <ArrowRight size={15} />
            </Link>
          }
        />
      </StaggerItem>

      <div className="donate-layout">
        <form className="donate-form-stack" onSubmit={onSubmit} noValidate>
          <StaggerItem className={`donate-clay-card form-section-card ${step1Done ? 'is-complete' : ''}`}>
            <div className="form-section-head">
              <motion.span
                className={`section-num clay-orb clay-orb-emerald mono-code ${step1Done ? 'done' : ''}`}
                animate={step1Done ? { scale: [1, 1.18, 1], rotate: [0, -6, 0] } : { scale: 1 }}
                transition={SPRING_PLAYFUL}
              >
                {step1Done ? <AnimatedCheck size={15} strokeWidth={2.6} /> : '01'}
              </motion.span>
              <div>
                <h2>What are you sharing?</h2>
                <p>Pick a category and give your food a clear, appetising name.</p>
              </div>
            </div>

            <LayoutGroup id="donate-categories">
              <div className="category-choices" style={{ marginBottom: 18 }}>
                {CATEGORIES.map((category) => {
                  const isActive = form.category === category.value;
                  const catTheme = CATEGORY_THEMES[category.value] || CATEGORY_THEMES.cooked;
                  return (
                    <motion.button
                      type="button"
                      key={category.value}
                      aria-pressed={isActive}
                      className={`category-choice clay-tile ${isActive ? 'active' : ''}`}
                      onClick={() => update('category', category.value)}
                      whileHover={{ y: -4, scale: 1.02 }}
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING_PLAYFUL}
                      style={{
                        '--cat-color': catTheme.color,
                        '--cat-soft': catTheme.soft,
                        '--cat-border': catTheme.border,
                      }}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="donate-category-pill"
                          className="category-choice-bg"
                          transition={SPRING_PLAYFUL}
                          aria-hidden="true"
                        />
                      )}
                      <span className="cc-inner">
                        <motion.span
                          className="cc-icon-box"
                          animate={
                            isActive
                              ? { scale: [1, 1.2, 1], rotate: [-10, 4, 0] }
                              : { scale: 1, rotate: 0 }
                          }
                          transition={SPRING_PLAYFUL}
                        >
                          <CategoryIcon category={category.value} size={18} />
                        </motion.span>
                        <span className="cc-label">{category.label}</span>
                        <AnimatePresence>
                          {isActive && (
                            <motion.span
                              className="cc-check"
                              initial={{ scale: 0, rotate: -30, opacity: 0 }}
                              animate={{ scale: 1, rotate: 0, opacity: 1 }}
                              exit={{ scale: 0, opacity: 0 }}
                              transition={SPRING_PLAYFUL}
                            >
                              <AnimatedCheck size={11} strokeWidth={2.7} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </LayoutGroup>
            <AnimatePresence>
              {errors.category && (
                <motion.span
                  className="field-error"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={SPRING_SNAPPY}
                >
                  {errors.category}
                </motion.span>
              )}
            </AnimatePresence>

            <div className="stack" style={{ '--stack-gap': 16 }}>
              <Field label="Food name" error={errors.foodName}>
                <div className="input-icon-wrap">
                  <UtensilsCrossed size={16} className="input-lead-icon" />
                  <input
                    className={`input input-with-icon ${errors.foodName ? 'invalid' : ''}`}
                    value={form.foodName}
                    onChange={(event) => update('foodName', event.target.value)}
                    placeholder="e.g. Vegetable biryani & cucumber raita"
                    maxLength={120}
                  />
                </div>
              </Field>
              <Field
                label="Description"
                hint="Preparation style, key ingredients, tray count or packaging."
              >
                <textarea
                  className="textarea"
                  value={form.description}
                  onChange={(event) => update('description', event.target.value)}
                  placeholder="Freshly cooked in insulated catering trays, mildly spiced and ready to serve."
                  maxLength={2000}
                />
              </Field>
            </div>
          </StaggerItem>

          <StaggerItem className={`donate-clay-card form-section-card ${step2Done ? 'is-complete' : ''}`}>
            <div className="form-section-head">
              <motion.span
                className={`section-num clay-orb clay-orb-amber mono-code ${step2Done ? 'done' : ''}`}
                animate={step2Done ? { scale: [1, 1.18, 1], rotate: [0, -6, 0] } : { scale: 1 }}
                transition={SPRING_PLAYFUL}
              >
                {step2Done ? <AnimatedCheck size={15} strokeWidth={2.6} /> : '02'}
              </motion.span>
              <div>
                <h2>How much, and until when?</h2>
                <p>1 portion equals one full meal. Set a realistic pickup deadline.</p>
              </div>
              <AnimatePresence mode="wait">
                <motion.span
                  key={mood.label}
                  className={`mood-pill mood-${mood.tone}`}
                  initial={{ opacity: 0, y: -6, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.92 }}
                  transition={SPRING_PLAYFUL}
                >
                  <Sparkles size={11} />
                  {mood.label}
                </motion.span>
              </AnimatePresence>
            </div>

            <div className="portions-control-row" style={{ marginBottom: 18 }}>
              <Field label="Portions available">
                <QuantityStepper
                  value={form.totalQty}
                  onChange={(value) => update('totalQty', value)}
                  min={1}
                  max={100000}
                  step={5}
                />
              </Field>
              <LayoutGroup id="donate-portions">
                <div className="preset-pills">
                  <span className="tiny muted" style={{ width: '100%' }}>Quick meal presets</span>
                  {PORTION_PRESETS.map((qty) => {
                    const active = Number(form.totalQty) === qty;
                    return (
                      <button
                        type="button"
                        key={qty}
                        aria-pressed={active}
                        className={`chip chip-gliding ${active ? 'active' : ''}`}
                        style={{ padding: '.36rem .72rem', fontSize: '.76rem' }}
                        onClick={() => update('totalQty', qty)}
                      >
                        {active && (
                          <motion.span
                            layoutId="donate-portion-pill"
                            className="chip-active-bg"
                            transition={SPRING_SNAPPY}
                          />
                        )}
                        <span className="chip-label mono-num">{qty} meals</span>
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>
            </div>
            {errors.totalQty && <span className="field-error">{errors.totalQty}</span>}

            <div className="form-grid">
              <Field label="Prepared at" error={errors.prepAt}>
                <input
                  type="datetime-local"
                  className={`input mono-code ${errors.prepAt ? 'invalid' : ''}`}
                  value={form.prepAt}
                  onChange={(event) => update('prepAt', event.target.value)}
                />
              </Field>
              <Field label="Collection deadline" error={errors.deadlineAt}>
                <input
                  type="datetime-local"
                  className={`input mono-code ${errors.deadlineAt ? 'invalid' : ''}`}
                  value={form.deadlineAt}
                  onChange={(event) => {
                    setActiveWindow(null);
                    update('deadlineAt', event.target.value);
                  }}
                />
              </Field>
            </div>

            <LayoutGroup id="donate-windows">
              <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
                <span className="tiny muted">Collection window:</span>
                {[2, 4, 6, 12].map((hours) => {
                  const active = activeWindow === hours;
                  return (
                    <button
                      type="button"
                      key={hours}
                      aria-pressed={active}
                      className={`chip chip-gliding ${active ? 'active' : ''}`}
                      style={{ padding: '.34rem .74rem', fontSize: '.76rem' }}
                      onClick={() => quickDeadline(hours)}
                    >
                      {active && (
                        <motion.span
                          layoutId="donate-window-pill"
                          className="chip-active-bg"
                          transition={SPRING_SNAPPY}
                        />
                      )}
                      <span className="chip-label mono-num">
                        <CalendarClock size={12} />+{hours}h
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>

            <div className="form-grid" style={{ marginTop: 18 }}>
              <Field label="Storage">
                <Select
                  value={form.storage}
                  options={STORAGE}
                  onChange={(value) => update('storage', value)}
                  ariaLabel="Storage"
                />
              </Field>
              <Field label="Dietary info">
                <Select
                  value={form.dietary}
                  options={DIETARY}
                  onChange={(value) => update('dietary', value)}
                  ariaLabel="Dietary info"
                />
              </Field>
            </div>
          </StaggerItem>

          <StaggerItem className={`donate-clay-card form-section-card ${step3Done ? 'is-complete' : ''}`}>
            <div className="form-section-head">
              <motion.span
                className={`section-num clay-orb clay-orb-teal mono-code ${step3Done ? 'done' : ''}`}
                animate={step3Done ? { scale: [1, 1.18, 1], rotate: [0, -6, 0] } : { scale: 1 }}
                transition={SPRING_PLAYFUL}
              >
                {step3Done ? <AnimatedCheck size={15} strokeWidth={2.6} /> : '03'}
              </motion.span>
              <div>
                <h2>Pickup, safety &amp; photo</h2>
                <p>Help the NGO driver arrive at the right door prepared.</p>
              </div>
            </div>

            <div className="stack" style={{ '--stack-gap': 16 }}>
              <Field label="Pickup address" error={errors.pickupAddress}>
                <div className="input-icon-wrap">
                  <MapPin size={16} className="input-lead-icon" />
                  <input
                    className={`input input-with-icon ${errors.pickupAddress ? 'invalid' : ''}`}
                    value={form.pickupAddress}
                    onChange={(event) => update('pickupAddress', event.target.value)}
                    placeholder="Street, building, area, city"
                    maxLength={300}
                  />
                </div>
              </Field>
              <div className="form-grid">
                <Field label="Allergens" hint="Optional. Separate with commas.">
                  <div className="input-icon-wrap">
                    <AlertTriangle size={15} className="input-lead-icon warn" />
                    <input
                      className="input input-with-icon"
                      value={form.allergens}
                      onChange={(event) => update('allergens', event.target.value)}
                      placeholder="e.g. dairy, nuts, gluten"
                      maxLength={300}
                    />
                  </div>
                </Field>
                <Field label="Pickup notes" hint="Gate code, entrance, or contact.">
                  <div className="input-icon-wrap">
                    <DoorOpen size={15} className="input-lead-icon" />
                    <input
                      className="input input-with-icon"
                      value={form.pickupNotes}
                      onChange={(event) => update('pickupNotes', event.target.value)}
                      placeholder="e.g. Ask at back kitchen door"
                      maxLength={500}
                    />
                  </div>
                </Field>
              </div>

              <Field
                label="Photo"
                hint="Optional — clear photos are requested twice as fast."
                error={errors.image}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="visually-hidden"
                  onChange={(event) => pickImage(event.target.files && event.target.files[0])}
                />
                <motion.div
                  className={`upload-zone ${imageUrl ? 'has-image' : ''} ${dragging ? 'dragging' : ''}`}
                  onClick={() => fileRef.current && fileRef.current.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const file = e.dataTransfer?.files?.[0];
                    if (file) pickImage(file);
                  }}
                  animate={dragging ? { scale: 1.01 } : { scale: 1 }}
                  transition={SPRING_SNAPPY}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') fileRef.current?.click();
                  }}
                >
                  {imageUrl ? (
                    <>
                      <img src={imageUrl} alt="Food preview" />
                      <div className="upload-actions">
                        <button
                          type="button"
                          className="upload-chip"
                          onClick={(event) => {
                            event.stopPropagation();
                            fileRef.current?.click();
                          }}
                        >
                          Change
                        </button>
                        <button type="button" className="upload-chip danger" onClick={removeImage}>
                          <Trash2 size={12} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                          Remove
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="upload-copy">
                      <span className="upload-icon-circle">
                        <ImagePlus size={24} />
                      </span>
                      <strong>{dragging ? 'Drop photo to attach' : 'Drag & drop or click to add a photo'}</strong>
                      <span>JPG, PNG or WebP · up to 5 MB</span>
                    </div>
                  )}
                </motion.div>
              </Field>
            </div>
          </StaggerItem>

          <StaggerItem className="donate-clay-card form-actions-bar">
            <motion.button
              type="button"
              className="btn btn-secondary"
              onClick={reset}
              disabled={submitting}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
            >
              Clear form
            </motion.button>
            <MagneticButton strength={6}>
              <button type="submit" className="btn btn-primary btn-lg btn-gloss" disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="btn-spinner" /> Publishing…
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    Publish listing
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </MagneticButton>
          </StaggerItem>
        </form>

        <aside className="preview-column">
          <SpotlightTiltCard
            className="donate-clay-card preview-card"
            glowColor="rgba(5, 150, 105, 0.14)"
            maxTilt={3.2}
          >
            <div className="preview-media" style={{ background: theme.bg }}>
              <span className="clay-blob clay-blob-a" aria-hidden="true" />
              <span className="clay-blob clay-blob-b" aria-hidden="true" />
              <AnimatePresence mode="wait">
                {imageUrl ? (
                  <motion.img
                    key="uploaded-img"
                    src={imageUrl}
                    alt="Food preview"
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={SPRING_TACTILE}
                  />
                ) : (
                  <motion.div
                    key={form.category}
                    className="preview-fallback"
                    style={{ background: theme.bg }}
                    initial={{ opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={SPRING_PLAYFUL}
                  >
                    <FloatingArt amplitude={6} duration={4.2}>
                      <motion.span
                        className="preview-cat-orb"
                        initial={{ rotate: -14, scale: 0.9 }}
                        animate={{ rotate: -4, scale: 1 }}
                        whileHover={{ rotate: 4, scale: 1.06 }}
                        transition={SPRING_PLAYFUL}
                        style={{
                          color: theme.color,
                          background: '#FFFFFF',
                          borderColor: theme.border,
                        }}
                      >
                        <CategoryIcon category={form.category} size={38} />
                      </motion.span>
                    </FloatingArt>
                  </motion.div>
                )}
              </AnimatePresence>
              <motion.span
                key={`cat-${form.category}`}
                className="preview-cat-badge"
                initial={{ opacity: 0, y: -4, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={SPRING_PLAYFUL}
                style={{ background: '#FFFFFF', color: theme.color, borderColor: theme.border }}
              >
                <CategoryIcon category={form.category} size={12} />
                {categoryLabel(form.category)}
              </motion.span>
              {windowHours !== null && (
                <span className={`preview-window-badge mono-num ${windowHours <= 2 ? 'urgent' : ''}`}>
                  <Clock size={11} /> {windowHours === 0 ? 'Expired' : `${windowHours}h window`}
                </span>
              )}
            </div>
            <div className="preview-body">
              <span className="preview-live">
                <span className="live-beacon" aria-hidden="true" /> Live marketplace preview
              </span>
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${preview.foodName}-${form.category}`}
                  className="preview-title"
                  initial={{ opacity: 0.65, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={SPRING_SNAPPY}
                >
                  {preview.foodName}
                </motion.div>
              </AnimatePresence>
              <div className="preview-meta">
                {user.orgName} · {form.pickupAddress.trim() ? form.pickupAddress.split(',').slice(-1)[0].trim() : 'Your kitchen'}
              </div>

              <AnimatePresence>
                {form.description.trim() && (
                  <motion.p
                    className="preview-desc-snippet"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={SPRING_SOFT}
                  >
                    {form.description.trim()}
                  </motion.p>
                )}
              </AnimatePresence>

              <motion.div className="preview-tag-row" layout transition={SPRING_SNAPPY}>
                <span className="preview-tag">
                  <Leaf size={11} style={{ color: 'var(--botanical)' }} /> {form.dietary}
                </span>
                <span className="preview-tag">
                  <Thermometer size={11} style={{ color: theme.color }} /> {form.storage}
                </span>
                <AnimatePresence>
                  {form.allergens.trim() && (
                    <motion.span
                      key="allergens-chip"
                      className="preview-tag warn"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={SPRING_SNAPPY}
                    >
                      <AlertTriangle size={11} /> {form.allergens.trim()}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>

              <div className="preview-facts">
                <div className="preview-fact">
                  <span>Portions</span>
                  <motion.span
                    key={form.totalQty}
                    className="mono-num"
                    initial={{ scale: 1.15, color: '#059669' }}
                    animate={{ scale: 1, color: '#14533B' }}
                    transition={SPRING_PLAYFUL}
                    style={{ fontWeight: 700 }}
                  >
                    {form.totalQty || 0} meals
                  </motion.span>
                </div>
                <div className="preview-fact">
                  <span>Prepared</span>
                  <span className="mono-code">{prepTs ? fmtDateTime(prepTs) : '—'}</span>
                </div>
                <div className="preview-fact">
                  <span>Collect by</span>
                  <span className="mono-code">{deadlineTs ? fmtDateTime(deadlineTs) : '—'}</span>
                </div>
              </div>
            </div>
          </SpotlightTiltCard>

          <div className="preview-hint card" style={{ padding: '12px 14px' }}>
            <ShieldCheck size={16} style={{ color: 'var(--botanical)', flexShrink: 0, marginTop: 1 }} />
            <span>
              By publishing you confirm the food is safe and properly stored. NGOs see the countdown
              live; pickup address stays hidden until acceptance.
            </span>
          </div>
        </aside>
      </div>

      {created && (
        <Modal
          title="Your listing is live"
          subtitle={
            <>
              <span className="mono-code">{created.reference}</span> · {created.foodName}
            </>
          }
          onClose={() => setCreated(null)}
        >
          <div className="success-modal">
            <FloatingArt amplitude={5} duration={4.5} className="success-art">
              <SuccessArt />
            </FloatingArt>
            <p className="body-lg" style={{ textAlign: 'center' }}>
              {created.totalQty} portions are now visible to nearby NGOs. Keep an eye on your requests —
              the first one often arrives within minutes.
            </p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <span className="success-ref mono-code">
                <AnimatedCheck size={14} strokeWidth={2.4} style={{ color: 'var(--botanical)' }} />
                Collect by {fmtDateTime(created.deadlineAt)}
              </span>
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setCreated(null)}>
                Share another
              </button>
              <motion.button
                className="btn btn-primary"
                onClick={() => navigate('/app/donations')}
                whileTap={{ scale: 0.98 }}
                transition={SPRING_TACTILE}
              >
                View my donations <ArrowRight size={15} />
              </motion.button>
            </div>
          </div>
        </Modal>
      )}
    </StaggerGroup>
  );
}
