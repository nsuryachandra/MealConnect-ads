import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  Compass,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { fmtDateTime, plural } from '../../lib/format';
import { AnimatePresence, motion } from 'motion/react';
import { ChipTabs, SPRING_SNAPPY, SPRING_TACTILE } from '../../components/Motion';
import {
  CategoryIcon,
  EmptyState,
  ErrorState,
  Modal,
  PageHead,
  SkeletonCard,
  StatusBadge,
  UrgencyBadge,
} from '../../components/ui';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'completed', label: 'Completed' },
  { value: 'closed', label: 'Closed' },
];

const CLOSED = ['rejected', 'cancelled', 'expired'];

function RequestThumb({ request }) {
  return (
    <span className="myrequest-thumb">
      {request.imagePath ? (
        <img src={request.imagePath} alt={request.foodName} loading="lazy" />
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
          <CategoryIcon category={request.category} size={24} />
        </span>
      )}
    </span>
  );
}

export default function NgoRequests() {
  const { success, error: toastError } = useToast();
  const [requests, setRequests] = useState(null);
  const [tab, setTab] = useState('all');
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api.get('/requests');
      setRequests(data.requests);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener('mc:refresh', refresh);
    return () => window.removeEventListener('mc:refresh', refresh);
  }, [load]);

  const counts = (requests || []).reduce(
    (acc, request) => {
      acc.all += 1;
      if (request.status === 'pending') acc.pending += 1;
      if (request.status === 'accepted' || request.status === 'partially_accepted') acc.accepted += 1;
      if (request.status === 'completed') acc.completed += 1;
      if (CLOSED.includes(request.status)) acc.closed += 1;
      return acc;
    },
    { all: 0, pending: 0, accepted: 0, completed: 0, closed: 0 }
  );

  const visible = (requests || []).filter((request) => {
    if (tab === 'all') return true;
    if (tab === 'accepted') return request.status === 'accepted' || request.status === 'partially_accepted';
    if (tab === 'closed') return CLOSED.includes(request.status);
    return request.status === tab;
  });

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.post(`/requests/${cancelTarget.id}/cancel`);
      setRequests((prev) =>
        (prev || []).map((item) =>
          item.id === cancelTarget.id ? { ...item, status: 'cancelled' } : item
        )
      );
      success('Request cancelled. The portions are available to others again.');
      setCancelTarget(null);
      await load();
      window.dispatchEvent(new Event('mc:refresh'));
    } catch (err) {
      toastError(err.message);
    } finally {
      setCancelling(false);
    }
  };

  if (error) {
    return (
      <ErrorState
        title="Could not load your requests"
        message={error}
        onRetry={load}
      />
    );
  }

  if (!requests) {
    return (
      <div className="myrequest-list">
        <SkeletonCard height={220} lines={4} />
        <SkeletonCard height={220} lines={4} />
        <SkeletonCard height={220} lines={4} />
      </div>
    );
  }

  return (
    <div>
      <PageHead
        title="My requests"
        sub="Follow every ask from the moment it is sent to the day the food reaches your community."
        actions={
          <Link to="/app/discover" className="btn btn-primary">
            <Compass size={16} /> Discover food
          </Link>
        }
      />

      <ChipTabs
        className="status-tabs"
        layoutId="ngo-requests-pill"
        ariaLabel="Request status"
        value={tab}
        onChange={setTab}
        items={TABS.map((entry) => ({
          value: entry.value,
          label: entry.label,
          count: counts[entry.value],
        }))}
      />

      {visible.length ? (
        <div className="myrequest-list">
          <AnimatePresence mode="popLayout">
            {visible.map((request, index) => {
              const accepted =
                request.status === 'accepted' ||
                request.status === 'partially_accepted' ||
                request.status === 'completed';
              const collected = request.status === 'completed';
              const decided = ['accepted', 'partially_accepted', 'rejected', 'completed', 'expired'].includes(
                request.status
              );

              return (
                <motion.article
                  layout="position"
                  className="myrequest-card card"
                  key={request.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ ...SPRING_TACTILE, delay: Math.min(index * 0.03, 0.18), layout: SPRING_SNAPPY }}
                >
                  <div className="myrequest-top">
                    <RequestThumb request={request} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="myrequest-title">{request.foodName || 'Food listing'}</div>
                      <div className="myrequest-sub">
                        <span className="mono-code">{request.reference}</span>
                        <span aria-hidden="true">·</span>
                        <span>{request.providerName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="mono-code">{fmtDateTime(request.createdAt)}</span>
                      </div>
                    </div>
                    <div className="myrequest-badges">
                      <StatusBadge status={request.status} />
                      <UrgencyBadge urgency={request.urgency} />
                    </div>
                  </div>

                  <div className="myrequest-progress">
                    <div className="req-num">
                      <div className="rn-val mono-num">{request.requestedQty}</div>
                      <div className="rn-label">Requested</div>
                    </div>
                    <div className="req-num">
                      <div className="rn-val mono-num" style={{ color: 'var(--forest)' }}>
                        {request.acceptedQty}
                      </div>
                      <div className="rn-label">Accepted</div>
                    </div>
                    <div className="req-num">
                      <div className="rn-val mono-num">{request.unfulfilledQty}</div>
                      <div className="rn-label">Unfulfilled</div>
                    </div>
                  </div>

                {request.status === 'rejected' && (
                  <div className="alert alert-error" style={{ marginBottom: 12 }}>
                    <X size={15} style={{ flexShrink: 0 }} />
                    <span>
                      <b>Declined by provider.</b>{' '}
                      {request.rejectionReason || 'No reason was given. Try another listing nearby.'}
                    </span>
                  </div>
                )}
                {request.status === 'partially_accepted' && (
                  <div className="alert alert-warning" style={{ marginBottom: 12 }}>
                    <ShoppingBag size={15} style={{ flexShrink: 0 }} />
                    <span>
                      {request.acceptedQty} of {request.requestedQty} portions were accepted. The rest could
                      not be fulfilled — the provider may have had more requests than food.
                    </span>
                  </div>
                )}

                <div className="timeline">
                  <div className="tl-item">
                    <span className="tl-rail">
                      <span className="tl-dot done" />
                      <span className={`tl-line ${decided ? 'done' : ''}`} />
                    </span>
                    <span className="tl-copy">
                      <b>Request sent</b> to {request.providerName}
                      <span className="tl-time">{fmtDateTime(request.createdAt)}</span>
                    </span>
                  </div>
                  <div className="tl-item">
                    <span className="tl-rail">
                      <span className={`tl-dot ${decided ? 'done' : ''}`} />
                      <span className={`tl-line ${accepted || collected ? 'done' : ''}`} />
                    </span>
                    <span className="tl-copy">
                      {request.status === 'pending' ? (
                        <>
                          <b>Waiting for a decision.</b> The provider reviews urgent requests first.
                        </>
                      ) : request.status === 'rejected' ? (
                        <>
                          <b>Declined.</b> {request.rejectionReason || 'The provider could not fulfil this ask.'}
                        </>
                      ) : request.status === 'cancelled' ? (
                        <>
                          <b>Withdrawn by you.</b> These portions can now go to another organisation.
                        </>
                      ) : request.status === 'expired' ? (
                        <>
                          <b>Expired.</b> The collection window closed before a decision.
                        </>
                      ) : (
                        <>
                          <b>
                            {request.acceptedQty} of {request.requestedQty} portions accepted.
                          </b>{' '}
                          {request.updatedAt ? (
                            <span className="tl-time">{fmtDateTime(request.updatedAt)}</span>
                          ) : null}
                        </>
                      )}
                    </span>
                  </div>
                  <div className="tl-item">
                    <span className="tl-rail">
                      <span className={`tl-dot ${request.collectionId ? 'done' : ''}`} />
                      <span className={`tl-line ${collected ? 'done' : ''}`} />
                    </span>
                    <span className="tl-copy">
                      {request.collectionId ? (
                        <>
                          <b>Collection scheduled</b> · <span className="mono-code">{request.collectionReference}</span>
                          <span className="tl-time">
                            {request.collectionStatus === 'pending'
                              ? 'ready to collect'
                              : request.collectionStatus}
                          </span>
                        </>
                      ) : (
                        <>
                          <b>Collection</b> appears here once a provider accepts.
                        </>
                      )}
                    </span>
                  </div>
                  <div className="tl-item">
                    <span className="tl-rail">
                      <span className={`tl-dot ${collected ? 'done' : ''}`} />
                    </span>
                    <span className="tl-copy">
                      <b>{collected ? 'Collected and completed' : 'Handover'}</b>
                      {collected && request.updatedAt ? (
                        <span className="tl-time">{fmtDateTime(request.updatedAt)}</span>
                      ) : (
                        <span className="tl-time">confirmation is recorded by the provider</span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="myrequest-actions">
                  <Link to={`/app/food/${request.donationId}`} className="btn btn-secondary btn-sm">
                    View listing <ArrowRight size={13} />
                  </Link>
                  {request.collectionId > 0 && (
                    <Link to="/app/collections" className="btn btn-secondary btn-sm">
                      <CalendarClock size={13} /> Collection details
                    </Link>
                  )}
                  {request.status === 'pending' && (
                    <button
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => setCancelTarget(request)}
                    >
                      <X size={13} /> Cancel request
                    </button>
                  )}
                  <span className="tiny muted" style={{ marginLeft: 'auto', alignSelf: 'center' }}>
                    {plural(request.requestedQty, 'portion')} requested
                  </span>
                </div>
              </motion.article>
            );
          })}
          </AnimatePresence>
        </div>
      ) : (
        <EmptyState
          title={
            tab === 'all'
              ? 'No requests yet'
              : `No ${TABS.find((entry) => entry.value === tab)?.label.toLowerCase()} requests`
          }
          text={
            tab === 'all'
              ? 'Find nearby surplus food and request the portions your community can use.'
              : 'Try another tab, or discover food that is available right now.'
          }
          action={
            <Link to="/app/discover" className="btn btn-primary">
              <ClipboardList size={15} /> Browse listings
            </Link>
          }
          art={tab === 'all'}
        />
      )}

      {cancelTarget && (
        <Modal
          title="Cancel this request?"
          subtitle={`${cancelTarget.foodName} · ${plural(cancelTarget.requestedQty, 'portion')}`}
          onClose={() => setCancelTarget(null)}
        >
          <p className="small muted" style={{ marginBottom: 16 }}>
            The provider will no longer see this ask, and any portions they were holding for you return to
            the listing. This cannot be undone.
          </p>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setCancelTarget(null)} disabled={cancelling}>
              Keep request
            </button>
            <button className="btn btn-danger" onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? (
                <>
                  <span className="btn-spinner" /> Cancelling…
                </>
              ) : (
                <>Yes, cancel it</>
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
