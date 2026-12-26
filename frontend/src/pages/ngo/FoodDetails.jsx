import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  Leaf,
  MapPin,
  Package,
  Phone,
  Send,
  ShieldCheck,
  Snowflake,
  UtensilsCrossed,
  Wheat,
} from 'lucide-react';
import { api } from '../../lib/api';
import {
  URGENCY,
  categoryLabel,
  collectionPrefOptions,
  fmtDateTime,
  fmtNumber,
  isRequestable,
  providerTypeLabel,
} from '../../lib/format';
import { SuccessArt } from '../../components/Art';
import {
  AnimatedCheck,
  FloatingArt,
  SPRING_SNAPPY,
  SPRING_SOFT,
  SPRING_TACTILE,
} from '../../components/Motion';
import {
  Avatar,
  CategoryIcon,
  Countdown,
  EmptyState,
  ErrorState,
  Field,
  QuantityStepper,
  Select,
  SkeletonCard,
  StatusBadge,
} from '../../components/ui';

const URGENCY_ICONS = { normal: Leaf, high: Clock, critical: AlertCircle };

export default function FoodDetails() {
  const { id } = useParams();
  const [donation, setDonation] = useState(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  const [quantity, setQuantity] = useState(5);
  const [urgency, setUrgency] = useState('normal');
  const [urgencyReason, setUrgencyReason] = useState('');
  const [collectionPref, setCollectionPref] = useState('today');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);

  const [nonce, setNonce] = useState(0);

  const prefOptions = useMemo(
    () => collectionPrefOptions(donation?.deadlineAt),
    [donation?.deadlineAt]
  );

  useEffect(() => {
    if (!prefOptions.length) return;
    if (!prefOptions.some((opt) => opt.value === collectionPref)) {
      setCollectionPref(prefOptions[0].value);
    }
  }, [prefOptions, collectionPref]);

  const retryLoad = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    setDonation(null);
    setNotFound(false);
    setError('');
    api
      .get(`/donations/${id}`)
      .then((result) => {
        if (!active) return;
        setDonation(result.donation);
        setQuantity(Math.min(5, Math.max(1, result.donation.availableQty)));
        const opts = collectionPrefOptions(result.donation.deadlineAt);
        if (opts.length) setCollectionPref(opts[0].value);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [id, nonce]);

  const requestable = useMemo(() => (donation ? isRequestable(donation) : false), [donation]);
  const closedReason = useMemo(() => {
    if (!donation) return '';
    if (donation.displayStatus === 'expired') return 'The collection window for this food has passed.';
    if (donation.displayStatus === 'completed') return 'Every portion from this listing was collected.';
    if (donation.displayStatus === 'cancelled') return 'The provider withdrew this listing.';
    if (donation.displayStatus === 'exhausted' || donation.availableQty === 0)
      return 'Every portion has already been claimed by other organisations.';
    return 'New requests are not being taken for this listing right now.';
  }, [donation]);

  const submitRequest = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!quantity || quantity < 1) {
      setFormError('Choose at least one portion.');
      return;
    }
    if (quantity > donation.availableQty) {
      setFormError(`Only ${donation.availableQty} portions are still available.`);
      return;
    }
    if (urgency !== 'normal' && urgencyReason.trim().length < 4) {
      setFormError('Please tell the provider why this is urgent (a few words is enough).');
      return;
    }
    setSubmitting(true);
    try {
      const result = await api.post('/requests', {
        donationId: donation.id,
        requestedQty: quantity,
        urgency,
        urgencyReason: urgency !== 'normal' ? urgencyReason.trim() : '',
        collectionPref,
        notes: notes.trim(),
      });
      setSuccess(result.request);
      window.dispatchEvent(new Event('mc:refresh'));
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (notFound) {
    return (
      <EmptyState
        title="This listing has moved on"
        text="It may have been completed, expired or withdrawn. There is other good food waiting nearby."
        action={
          <Link to="/app/discover" className="btn btn-primary">
            Back to discover
          </Link>
        }
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Could not load this listing"
        message={error}
        onRetry={retryLoad}
      />
    );
  }

  if (!donation) {
    return (
      <div className="detail-layout">
        <SkeletonCard height={360} lines={5} />
        <SkeletonCard height={360} lines={4} />
      </div>
    );
  }

  return (
    <div>
      <Link to="/app/discover" className="detail-back">
        <ArrowLeft size={15} /> Back to discover
      </Link>

      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-image">
            {donation.imagePath ? (
              <img src={donation.imagePath} alt={donation.foodName} />
            ) : (
              <div className="detail-image-fallback">
                <span
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: 28,
                    display: 'grid',
                    placeItems: 'center',
                    background: 'linear-gradient(150deg, #EFF5E5, #DEEACD)',
                    color: 'var(--botanical)',
                  }}
                >
                  <CategoryIcon category={donation.category} size={44} />
                </span>
              </div>
            )}
            <span style={{ position: 'absolute', top: 14, left: 14 }}>
              <span className="badge badge-available">
                <CategoryIcon category={donation.category} size={12} />
                {categoryLabel(donation.category)}
              </span>
            </span>
          </div>

          <div className="detail-head">
            <h1 className="detail-title">{donation.foodName}</h1>
            <div className="detail-head-badges">
              <StatusBadge status={donation.displayStatus} />
              <span className="badge badge-reserved">{donation.reference}</span>
            </div>
          </div>

          <div className="detail-provider">
            <Avatar name={donation.providerName} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="provider-name">{donation.providerName}</div>
              <div className="provider-sub">
                {providerTypeLabel(donation.providerType)}
                {donation.providerContact ? ` · ${donation.providerContact}` : ''}
              </div>
            </div>
            {donation.providerPhone && (
              <span className="tiny muted row" style={{ gap: 5 }}>
                <Phone size={13} /> {donation.providerPhone}
              </span>
            )}
          </div>

          {donation.description && <p className="detail-description">{donation.description}</p>}

          <div className="detail-facts">
            <div className="fact">
              <span className="fact-label">
                <Package size={12} /> Available portions
              </span>
              <div className="fact-value">{fmtNumber(donation.availableQty)} of {fmtNumber(donation.totalQty)}</div>
            </div>
            <div className="fact">
              <span className="fact-label">
                <UtensilsCrossed size={12} /> Category
              </span>
              <div className="fact-value">{categoryLabel(donation.category)}</div>
            </div>
            <div className="fact">
              <span className="fact-label">
                <Clock size={12} /> Prepared
              </span>
              <div className="fact-value">{fmtDateTime(donation.prepAt)}</div>
            </div>
            <div className="fact">
              <span className="fact-label">
                <CalendarClock size={12} /> Collect before
              </span>
              <div className="fact-value">{fmtDateTime(donation.deadlineAt)}</div>
            </div>
            <div className="fact">
              <span className="fact-label">
                <Snowflake size={12} /> Storage
              </span>
              <div className="fact-value">{donation.storage || 'Ask the provider'}</div>
            </div>
            <div className="fact">
              <span className="fact-label">
                <Leaf size={12} /> Dietary
              </span>
              <div className="fact-value">{donation.dietary || 'Not specified'}</div>
            </div>
            <div className="fact">
              <span className="fact-label">
                <Wheat size={12} /> Allergens
              </span>
              <div className="fact-value">{donation.allergens || 'Not specified — please ask'}</div>
            </div>
            <div className="fact">
              <span className="fact-label">
                <MapPin size={12} /> Pickup address
              </span>
              <div className="fact-value">{donation.pickupAddress}</div>
            </div>
          </div>

          {donation.pickupNotes && (
            <div className="alert alert-info" style={{ marginBottom: 16 }}>
              <Info size={16} style={{ flexShrink: 0 }} />
              <span>
                <b>Pickup notes:</b> {donation.pickupNotes}
              </span>
            </div>
          )}

          <div className="alert alert-warning" style={{ marginBottom: 16 }}>
            <ShieldCheck size={16} style={{ flexShrink: 0 }} />
            <span>
              Please collect within the window and bring your own food-safe containers. If plans change,
              cancel your request so another organisation can use the food.
            </span>
          </div>
        </div>

        <div className="request-panel card">
          {success ? (
            <motion.div
              className="request-success"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={SPRING_TACTILE}
            >
              <FloatingArt amplitude={5} duration={4.5} style={{ width: 130, margin: '0 auto' }}>
                <SuccessArt />
              </FloatingArt>
              <h3>Request sent</h3>
              <p>
                {donation.providerName} will review your request. You will see the outcome under My requests.
              </p>
              <span className="success-ref mono-code">
                <AnimatedCheck size={14} strokeWidth={2.4} style={{ color: 'var(--botanical)' }} />
                {success.reference}
              </span>
              <div className="stack" style={{ '--stack-gap': 8 }}>
                <Link to="/app/requests" className="btn btn-primary">
                  <CheckCircle2 size={16} /> View my requests
                </Link>
                <Link to="/app/discover" className="btn btn-secondary">
                  Keep browsing
                </Link>
              </div>
            </motion.div>
          ) : requestable ? (
            <form onSubmit={submitRequest} noValidate>
              <div className="rp-available">
                <div>
                  <div className="rp-big mono-num">
                    {fmtNumber(donation.availableQty)} <span className="unit">portions</span>
                  </div>
                  <span className="tiny muted">available right now</span>
                </div>
                <Countdown deadlineAt={donation.deadlineAt} />
              </div>

              {formError && (
                <div className="alert alert-error" style={{ marginBottom: 14 }}>
                  {formError}
                </div>
              )}

              <Field label="How many portions do you need?">
                <QuantityStepper
                  value={quantity}
                  onChange={setQuantity}
                  min={1}
                  max={donation.availableQty}
                  step={5}
                />
                <div className="row" style={{ gap: 6, marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setQuantity(Math.max(1, Math.floor(donation.availableQty / 2)))}
                  >
                    Half ({Math.max(1, Math.floor(donation.availableQty / 2))})
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setQuantity(donation.availableQty)}
                  >
                    All ({donation.availableQty})
                  </button>
                </div>
              </Field>

              <Field label="How urgent is this need?" style={{ marginTop: 14 }}>
                <LayoutGroup id="urgency-selector">
                  <div className="urgency-options">
                    {Object.entries(URGENCY).map(([value, meta]) => {
                      const Icon = URGENCY_ICONS[value];
                      const active = urgency === value;
                      return (
                        <button
                          type="button"
                          key={value}
                          data-u={value}
                          className={`urgency-option ${active ? 'active' : ''}`}
                          onClick={() => setUrgency(value)}
                          aria-pressed={active}
                        >
                          {active && (
                            <motion.span
                              layoutId="urgency-active-bg"
                              className="urgency-option-bg"
                              transition={SPRING_SNAPPY}
                              aria-hidden="true"
                            />
                          )}
                          <span className="uo-icon">
                            <Icon size={15} />
                          </span>
                          <span style={{ position: 'relative', zIndex: 1 }}>
                            <span className="uo-title">{meta.label}</span>
                            <span className="uo-desc" style={{ display: 'block' }}>
                              {meta.desc}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </LayoutGroup>
              </Field>

              <AnimatePresence initial={false}>
                {urgency !== 'normal' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={SPRING_SOFT}
                    style={{ overflow: 'hidden' }}
                  >
                    <Field
                      label="Why is it urgent?"
                      hint="Shared with the provider to help them prioritise fairly."
                      style={{ marginTop: 12 }}
                    >
                      <textarea
                        className="textarea"
                        rows={2}
                        value={urgencyReason}
                        onChange={(event) => setUrgencyReason(event.target.value)}
                        placeholder="e.g. Evening meal service for 40 people starts at 6pm."
                        maxLength={240}
                      />
                    </Field>
                  </motion.div>
                )}
              </AnimatePresence>

              <Field label="Collection preference" style={{ marginTop: 12 }}>
                <Select
                  value={collectionPref}
                  options={prefOptions}
                  onChange={setCollectionPref}
                  ariaLabel="Collection preference"
                />
              </Field>

              <Field label="Note to the provider" hint="Optional" style={{ marginTop: 12 }}>
                <textarea
                  className="textarea"
                  rows={2}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Anything they should know about pickup?"
                  maxLength={240}
                />
              </Field>

              <button
                className="btn btn-primary"
                type="submit"
                disabled={submitting}
                style={{ marginTop: 16, width: '100%' }}
              >
                {submitting ? (
                  <>
                    <span className="btn-spinner" /> Sending…
                  </>
                ) : (
                  <>
                    <Send size={16} /> Send request
                  </>
                )}
              </button>
              <p className="tiny muted" style={{ marginTop: 10, textAlign: 'center' }}>
                The provider decides how many portions to accept. Urgent requests are reviewed first.
              </p>
            </form>
          ) : (
            <div className="request-success">
              <span
                className="icon-bubble"
                style={{ width: 58, height: 58, borderRadius: 18, margin: '0 auto 4px' }}
              >
                <Package size={24} />
              </span>
              <h3>Requests are closed</h3>
              <p>{closedReason}</p>
              <Link to="/app/discover" className="btn btn-primary" style={{ marginTop: 10 }}>
                Find other food
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
