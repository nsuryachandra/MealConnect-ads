import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Inbox,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { URGENCY, collectionPrefLabel, fmtDateTime, plural } from '../../lib/format';
import { AnimatePresence, motion } from 'motion/react';
import {
  AnimatedCheck,
  ChipTabs,
  MagneticButton,
  SpotlightTiltCard,
  SPRING_SNAPPY,
  SPRING_TACTILE,
} from '../../components/Motion';
import {
  Countdown,
  EmptyState,
  ErrorState,
  Modal,
  PageHead,
  QuantityStepper,
  SkeletonCard,
  StatusBadge,
  UrgencyBadge,
} from '../../components/ui';

const COLLECTION_STATUS = {
  pending: 'Ready for handover',
  completed: 'Completed',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'partially_accepted', label: 'Partly accepted' },
  { key: 'rejected', label: 'Declined' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'expired', label: 'Expired' },
  { key: 'all', label: 'All' },
];

export default function Requests() {
  const { success, error: toastError } = useToast();
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('pending');
  const [acceptTarget, setAcceptTarget] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [declineTarget, setDeclineTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [acceptSuccess, setAcceptSuccess] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api.get('/requests');
      setRequests(data.requests || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const base = { all: requests ? requests.length : 0 };
    for (const item of TABS) {
      if (item.key === 'all') continue;
      base[item.key] = requests ? requests.filter((r) => r.status === item.key).length : 0;
    }
    return base;
  }, [requests]);

  const visible = useMemo(() => {
    if (!requests) return [];
    return requests.filter((request) => tab === 'all' || request.status === tab);
  }, [requests, tab]);

  const topPriority = useMemo(() => {
    if (!requests) return null;
    return requests.find((request) => request.status === 'pending' && request.priorityRank === 1) || null;
  }, [requests]);

  const openAccept = (request) => {
    const max = Math.min(request.unfulfilledQty, request.availableQty);
    setAcceptSuccess(false);
    setAcceptTarget(request);
    setQuantity(Math.max(1, max));
  };

  const openDecline = (request) => {
    setDeclineTarget(request);
    setReason('');
  };

  const submitAccept = async () => {
    if (!acceptTarget) return;
    setBusy(true);
    try {
      const result = await api.post(`/requests/${acceptTarget.id}/accept`, { quantity });
      setAcceptSuccess(true);
      const nextStatus = result.collection.quantity >= acceptTarget.unfulfilledQty ? 'accepted' : 'partially_accepted';
      setRequests((prev) =>
        (prev || []).map((item) =>
          item.id === acceptTarget.id
            ? {
                ...item,
                status: nextStatus,
                acceptedQty: item.acceptedQty + result.collection.quantity,
                unfulfilledQty: Math.max(0, item.unfulfilledQty - result.collection.quantity),
                collectionReference: result.collection.reference,
                collectionId: result.collection.id,
              }
            : item
        )
      );
      success(
        `Accepted ${result.collection.quantity} portions from ${acceptTarget.ngoName}. ${result.collection.reference} is now in your collection queue.`
      );
      setTimeout(() => {
        setAcceptTarget(null);
        setAcceptSuccess(false);
        load();
        window.dispatchEvent(new Event('mc:refresh'));
      }, 360);
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitDecline = async () => {
    if (!declineTarget) return;
    setBusy(true);
    try {
      await api.post(`/requests/${declineTarget.id}/reject`, { reason: reason.trim() });
      setRequests((prev) =>
        (prev || []).map((item) =>
          item.id === declineTarget.id ? { ...item, status: 'rejected', rejectionReason: reason.trim() } : item
        )
      );
      success(`${declineTarget.reference} has been declined.`);
      setDeclineTarget(null);
      load();
      window.dispatchEvent(new Event('mc:refresh'));
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const maxAccept = acceptTarget
    ? Math.min(acceptTarget.unfulfilledQty, acceptTarget.availableQty)
    : 1;

  return (
    <div>
      <PageHead
        title="Requests"
        sub="Requests are already ordered by fairness and urgency. Deal with the top of the queue first; the community is counting on it."
        actions={
          <Link to="/app/collections" className="btn btn-secondary">
            Collection queue <ArrowRight size={15} />
          </Link>
        }
      />

      {error && (
        <ErrorState
          title="Could not load requests"
          message={error}
          onRetry={load}
        />
      )}

      {topPriority && (
        <SpotlightTiltCard
          className="recommend-card"
          glowColor="rgba(5, 150, 105, 0.14)"
          maxTilt={2.5}
        >
          <div>
            <span className="recommend-kicker">
              {topPriority.urgency === 'critical' ? (
                <span className="live-beacon live-beacon--urgent" aria-hidden="true" />
              ) : (
                <Sparkles size={14} />
              )}
              Next in your priority order
            </span>
            <h2 className="recommend-title">
              {topPriority.ngoName} needs <span className="mono-num">{plural(topPriority.unfulfilledQty, 'portion')}</span> of{' '}
              {topPriority.foodName}
            </h2>
            <p className="recommend-reason">
              {topPriority.urgencyReason ||
                `This request has been waiting the longest relative to the urgency it carries. A collection keeps a meal service on schedule.`}
            </p>
            <div className="recommend-meta">
              <span>
                Urgency: <b>{URGENCY[topPriority.urgency]?.label || 'Normal'}</b>
              </span>
              <span>
                Donation: <b className="mono-code">{topPriority.donationReference}</b>
              </span>
              <span>
                Collect by: <b className="mono-code">{fmtDateTime(topPriority.deadlineAt)}</b>
              </span>
            </div>
          </div>
          <div className="recommend-side">
            <span className="request-ngo mono-code">{topPriority.reference}</span>
            <Countdown deadlineAt={topPriority.deadlineAt} />
            <MagneticButton strength={5}>
              <button
                className="btn btn-primary"
                onClick={() => openAccept(topPriority)}
                disabled={Math.min(topPriority.unfulfilledQty, topPriority.availableQty) <= 0}
              >
                <CheckCircle2 size={16} />
                Review & accept
              </button>
            </MagneticButton>
            <button className="btn btn-secondary btn-sm" onClick={() => openDecline(topPriority)}>
              Decline
            </button>
          </div>
        </SpotlightTiltCard>
      )}

      <div className="request-toolbar">
        <ChipTabs
          layoutId="provider-requests-pill"
          ariaLabel="Filter requests"
          value={tab}
          onChange={setTab}
          items={TABS.map((item) => ({
            value: item.key,
            label: item.label,
            count: counts[item.key],
          }))}
        />
        <span className="tiny muted">Ordered by urgency, then waiting time.</span>
      </div>

      {!requests && !error && (
        <div className="request-list">
          <SkeletonCard height={172} lines={3} />
          <SkeletonCard height={172} lines={3} />
          <SkeletonCard height={172} lines={3} />
        </div>
      )}

      {requests && requests.length === 0 && (
        <div className="card">
          <EmptyState
            title="No requests yet"
            text="When an NGO requests your food, it arrives here ordered by urgency and waiting time."
            action={
              <Link to="/app/donations" className="btn btn-primary">
                <Inbox size={16} /> View your listings
              </Link>
            }
          />
        </div>
      )}

      {requests && requests.length > 0 && visible.length === 0 && (
        <div className="card">
          <EmptyState title="Nothing in this queue" text="No requests have this status right now." art={false} />
        </div>
      )}

      {visible.length > 0 && (
        <div className="request-list">
          <AnimatePresence mode="popLayout">
            {visible.map((request, index) => {
              const canAct = request.status === 'pending';
              const max = Math.min(request.unfulfilledQty, request.availableQty);
              return (
                <motion.article
                  layout="position"
                  className={`request-card card urgency-${request.urgency}`}
                  key={request.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  whileHover={{ y: -2 }}
                  transition={{ ...SPRING_TACTILE, delay: Math.min(index * 0.03, 0.18), layout: SPRING_SNAPPY }}
                >
                <div style={{ minWidth: 0 }}>
                  <div className="request-top">
                    {request.status === 'pending' && request.priorityRank && (
                      <span className="priority-rank mono-code">
                        {request.urgency === 'critical' && (
                          <span className="live-beacon live-beacon--urgent" aria-hidden="true" />
                        )}
                        {request.priorityRank === 1 ? '#1 · Next in line' : `#${request.priorityRank} in line`}
                      </span>
                    )}
                    <UrgencyBadge urgency={request.urgency} />
                    <StatusBadge status={request.status} />
                    <span className="request-food mono-code">{request.reference}</span>
                  </div>

                  <div>
                    <span className="request-ngo">{request.ngoName}</span>{' '}
                    <span className="request-food">
                      requested {plural(request.requestedQty, 'portion')} of {request.foodName}
                    </span>
                  </div>

                  {request.urgencyReason && (
                    <p className="request-reason">“{request.urgencyReason}”</p>
                  )}

                  <div className="request-qty-block">
                    <div className="rq">
                      <span className="rq-label">Requested</span>
                      <span className="rq-value mono-num">{request.requestedQty}</span>
                    </div>
                    <span className="rq-divider" />
                    <div className="rq">
                      <span className="rq-label">Accepted</span>
                      <span className="rq-value mono-num">{request.acceptedQty}</span>
                    </div>
                    <span className="rq-divider" />
                    <div className="rq">
                      <span className="rq-label">Remaining</span>
                      <span className="rq-value mono-num">{request.unfulfilledQty}</span>
                    </div>
                  </div>

                  <div className="request-essentials">
                    <span>
                      <Clock size={12} />
                      {fmtDateTime(request.createdAt)}
                    </span>
                    <span>
                      <MapPin size={12} />
                      {request.pickupAddress || 'Pickup details shared after acceptance'}
                    </span>
                    {canAct && (
                      <span>
                        <Clock size={12} />
                        Available: {request.availableQty} portions
                      </span>
                    )}
                    {request.collectionReference && (
                      <span>
                        <CheckCircle2 size={12} />
                        {request.collectionReference} ·{' '}
                        {COLLECTION_STATUS[request.collectionStatus] || request.collectionStatus}
                      </span>
                    )}
                  </div>

                  {request.rejectionReason && (
                    <p className="request-reason">Declined: {request.rejectionReason}</p>
                  )}
                  {request.notes && <p className="request-reason">“{request.notes}”</p>}
                </div>

                <div className="request-actions">
                  {canAct ? (
                    <>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => openAccept(request)}
                        disabled={max <= 0}
                        title={max <= 0 ? 'No portions remain on this listing' : undefined}
                      >
                        <CheckCircle2 size={14} />
                        Accept portions
                      </button>
                      <button className="btn btn-outline-danger btn-sm" onClick={() => openDecline(request)}>
                        <XCircle size={14} />
                        Decline
                      </button>
                    </>
                  ) : request.collectionId ? (
                    <Link to="/app/collections" className="btn btn-soft btn-sm">
                      View collection <ArrowRight size={13} />
                    </Link>
                  ) : (
                    <a
                      href={`mailto:${request.ngoEmail}`}
                      className="btn btn-secondary btn-sm"
                    >
                      <Mail size={14} /> Contact NGO
                    </a>
                  )}
                </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {acceptTarget && (
        <Modal
          title={`Accept portions · ${acceptTarget.reference}`}
          subtitle={`${acceptTarget.ngoName} · ${acceptTarget.foodName}`}
          onClose={() => (busy ? null : setAcceptTarget(null))}
        >
          <div className="handover-summary">
            <span className="icon-bubble">
              <Users size={18} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '.9rem' }}>{acceptTarget.ngoContact}</div>
              <div className="row wrap" style={{ gap: 10, fontSize: '.78rem', color: 'var(--muted)' }}>
                <span className="row" style={{ gap: 4 }}>
                  <Phone size={12} /> {acceptTarget.ngoPhone}
                </span>
                <span className="row" style={{ gap: 4 }}>
                  <Mail size={12} /> {acceptTarget.ngoEmail}
                </span>
              </div>
            </div>
          </div>

          {maxAccept <= 0 ? (
            <div className="alert alert-warning">
              <XCircle size={16} style={{ flexShrink: 0 }} />
              <span>
                This listing has no portions left to accept. Cancel the request or wait for the NGO to
                update their need.
              </span>
            </div>
          ) : (
            <>
              <div className="alert alert-info" style={{ marginBottom: 16 }}>
                <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                <span>
                  They asked for {acceptTarget.unfulfilledQty}. You can accept up to {maxAccept} based on
                  what remains on {acceptTarget.donationReference}. Partial acceptance is welcome.
                </span>
              </div>
              <div className="row wrap" style={{ justifyContent: 'space-between', gap: 14 }}>
                <span className="field-label">Portions to accept</span>
                <QuantityStepper value={quantity} onChange={setQuantity} min={1} max={maxAccept} />
              </div>
              <div className="field" style={{ marginTop: 14 }}>
                <span className="field-label">Collection preference</span>
                <p className="small muted">
                  {collectionPrefLabel(acceptTarget.collectionPref) || 'No preference shared'} · Collect by{' '}
                  {fmtDateTime(acceptTarget.deadlineAt)}
                </p>
              </div>
              <div className="modal-actions">
                <button className="btn btn-secondary" onClick={() => setAcceptTarget(null)} disabled={busy || acceptSuccess}>
                  Back
                </button>
                <button className="btn btn-primary" onClick={submitAccept} disabled={busy || acceptSuccess || quantity <= 0}>
                  {acceptSuccess ? (
                    <>
                      <AnimatedCheck size={16} strokeWidth={2.4} />
                      Accepted &amp; queued
                    </>
                  ) : busy ? (
                    <>
                      <span className="btn-spinner" /> Accepting…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      Accept {quantity} {quantity === 1 ? 'portion' : 'portions'}
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}

      {declineTarget && (
        <Modal
          title={`Decline ${declineTarget.reference}?`}
          subtitle={`${declineTarget.ngoName} · ${declineTarget.foodName}`}
          onClose={() => (busy ? null : setDeclineTarget(null))}
        >
          <p className="small muted" style={{ marginBottom: 14 }}>
            The NGO will see that this request was declined. A short reason helps them plan their next
            request.
          </p>
          <div className="field">
            <label>Reason (optional)</label>
            <textarea
              className="textarea"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. The remaining portions are already committed."
              maxLength={300}
            />
          </div>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setDeclineTarget(null)} disabled={busy}>
              Keep request
            </button>
            <button className="btn btn-danger" onClick={submitDecline} disabled={busy}>
              {busy ? (
                <>
                  <span className="btn-spinner" /> Declining…
                </>
              ) : (
                <>
                  <XCircle size={15} /> Decline request
                </>
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
