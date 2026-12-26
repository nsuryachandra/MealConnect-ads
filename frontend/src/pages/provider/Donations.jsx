import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Inbox,
  PlusCircle,
  Search,
  XCircle,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import {
  categoryLabel,
  displayStatusLabel,
  fmtDate,
  fmtNumber,
  plural,
} from '../../lib/format';
import { AnimatePresence, motion } from 'motion/react';
import { ChipTabs, SPRING_SNAPPY, SPRING_SOFT, SPRING_TACTILE } from '../../components/Motion';
import {
  Countdown,
  EmptyState,
  ErrorState,
  FoodImage,
  Modal,
  PageHead,
  SkeletonCard,
  StatusBadge,
} from '../../components/ui';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'available', label: 'Available' },
  { key: 'expiring', label: 'Expiring' },
  { key: 'reserved', label: 'Reserved' },
  { key: 'completed', label: 'Completed' },
  { key: 'expired', label: 'Expired' },
  { key: 'cancelled', label: 'Cancelled' },
];

function matchesFilter(donation, filter) {
  if (filter === 'all') return true;
  if (filter === 'reserved')
    return donation.displayStatus === 'fully_reserved' || donation.displayStatus === 'exhausted';
  return donation.displayStatus === filter;
}

export default function Donations() {
  const { success, error: toastError } = useToast();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [debounced, setDebounced] = useState(searchParams.get('q') || '');
  const [donations, setDonations] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async (search) => {
    setError('');
    try {
      const data = await api.get(`/donations${search ? `?q=${encodeURIComponent(search)}` : ''}`);
      setDonations(data.donations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setLoading(true);
    load(debounced);
  }, [debounced, load]);

  const counts = useMemo(() => {
    const base = { all: donations ? donations.length : 0 };
    for (const item of FILTERS) {
      if (item.key === 'all') continue;
      base[item.key] = donations ? donations.filter((d) => matchesFilter(d, item.key)).length : 0;
    }
    return base;
  }, [donations]);

  const visible = useMemo(() => {
    if (!donations) return [];
    return donations.filter((donation) => matchesFilter(donation, filter));
  }, [donations, filter]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.post(`/donations/${cancelTarget.id}/cancel`, {});
      success(`${cancelTarget.reference} has been cancelled. Pending requests were notified.`);
      setCancelTarget(null);
      load(debounced);
      window.dispatchEvent(new Event('mc:refresh'));
    } catch (err) {
      toastError(err.message);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div>
      <PageHead
        title="My donations"
        sub="Every listing you have shared, with its full portion story — what is available, reserved, collected and what expired."
        actions={
          <Link to="/app/donate" className="btn btn-primary">
            <PlusCircle size={16} />
            Share food
          </Link>
        }
      />

      <div className="donation-toolbar">
        <div className="search-wrap">
          <Search size={16} />
          <input
            className="input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by food name or DON reference"
            aria-label="Search donations"
          />
        </div>
        <ChipTabs
          layoutId="donations-filter-pill"
          ariaLabel="Filter donations"
          value={filter}
          onChange={setFilter}
          items={FILTERS.map((item) => ({
            value: item.key,
            label: item.label,
            count: counts[item.key],
          }))}
        />
      </div>

      {error && (
        <ErrorState
          title="Could not load donations"
          message={error}
          onRetry={() => load(debounced)}
        />
      )}

      {loading && !donations && !error && (
        <div className="donation-list">
          <SkeletonCard height={164} lines={3} />
          <SkeletonCard height={164} lines={3} />
          <SkeletonCard height={164} lines={3} />
        </div>
      )}

      {!loading && donations && donations.length === 0 && (
        <div className="card">
          <EmptyState
            title={debounced ? 'No listings match that search' : 'Your first listing is waiting'}
            text={
              debounced
                ? 'Try a different food name or a reference such as DON-000001.'
                : 'Share surplus food and nearby NGOs will be able to request exactly what they need.'
            }
            action={
              <Link to="/app/donate" className="btn btn-primary">
                <PlusCircle size={16} /> Share surplus food
              </Link>
            }
          />
        </div>
      )}

      {donations && donations.length > 0 && visible.length === 0 && (
        <div className="card">
          <EmptyState
            title="Nothing in this view"
            text="There are no donations with this status right now."
            art={false}
          />
        </div>
      )}

      {visible.length > 0 && (
        <div className="donation-list">
          <AnimatePresence mode="popLayout">
            {visible.map((donation, index) => {
              const total = Math.max(donation.totalQty, 1);
              const segments = [
                { key: 'available', value: donation.availableQty, cls: 'seg-available' },
                { key: 'reserved', value: donation.reservedQty, cls: 'seg-reserved' },
                { key: 'completed', value: donation.completedQty, cls: 'seg-completed' },
                { key: 'expired', value: donation.expiredQty, cls: 'seg-expired' },
                { key: 'cancelled', value: donation.cancelledQty, cls: 'seg-cancelled' },
              ].filter((segment) => segment.value > 0);
              const canCancel =
                donation.status === 'active' && donation.reservedQty === 0 && donation.availableQty > 0;

              return (
                <motion.article
                  layout="position"
                  className="donation-card card"
                  key={donation.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  whileHover={{ y: -2 }}
                  transition={{ ...SPRING_TACTILE, delay: Math.min(index * 0.03, 0.18), layout: SPRING_SNAPPY }}
                >
                <FoodImage donation={donation}>
                  <span className="image-badge">
                    <StatusBadge status={donation.displayStatus} label={displayStatusLabel(donation.displayStatus)} />
                  </span>
                </FoodImage>

                <div style={{ minWidth: 0 }}>
                  <div className="donation-head">
                    <div>
                      <div className="donation-name">{donation.foodName}</div>
                      <div className="donation-sub">
                        <span>{categoryLabel(donation.category)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="mono-code">{donation.reference}</span>
                        <span aria-hidden="true">·</span>
                        <span className="row mono-code" style={{ gap: 4 }}>
                          <CalendarDays size={12} />
                          {fmtDate(donation.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="donation-stats">
                    <div className="donation-stat">
                      <div className="ds-label">Total</div>
                      <div className="ds-value mono-num">{fmtNumber(donation.totalQty)}</div>
                    </div>
                    <div className="donation-stat">
                      <div className="ds-label">Available</div>
                      <div className="ds-value mono-num">{fmtNumber(donation.availableQty)}</div>
                    </div>
                    <div className="donation-stat">
                      <div className="ds-label">Reserved</div>
                      <div className="ds-value mono-num">{fmtNumber(donation.reservedQty)}</div>
                    </div>
                    <div className="donation-stat">
                      <div className="ds-label">Collected</div>
                      <div className="ds-value mono-num">{fmtNumber(donation.completedQty)}</div>
                    </div>
                  </div>

                  <div className="portion-mix" aria-hidden="true">
                    {segments.map((segment) => (
                      <motion.span
                        key={segment.key}
                        className={`portion-seg ${segment.cls}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${(segment.value / total) * 100}%` }}
                        transition={SPRING_SOFT}
                      />
                    ))}
                  </div>
                  <div className="portion-legend">
                    {segments.map((segment) => (
                      <span key={segment.key}>
                        <span
                          className={`legend-dot ${
                            segment.key === 'available'
                              ? 'seg-available'
                              : segment.cls
                          }`}
                          style={{
                            background:
                              segment.key === 'available'
                                ? '#10B981'
                                : segment.key === 'reserved'
                                ? 'var(--amber)'
                                : segment.key === 'completed'
                                ? 'var(--forest)'
                                : segment.key === 'expired'
                                ? '#CBD5E1'
                                : 'var(--danger)',
                          }}
                        />
                        <span className="mono-num">{segment.value}</span> {segment.key}
                      </span>
                    ))}
                  </div>

                  <div className="donation-footer">
                    {donation.availableQty > 0 && donation.status === 'active' && (
                      <Countdown deadlineAt={donation.deadlineAt} />
                    )}
                    {donation.pendingRequestCount > 0 && (
                      <span className="req-ping">
                        <Inbox size={12} />
                        {plural(donation.pendingRequestCount, 'pending request')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="donation-actions">
                  {donation.pendingRequestCount > 0 && (
                    <Link to="/app/requests" className="btn btn-soft btn-sm">
                      <Inbox size={14} />
                      Review requests
                    </Link>
                  )}
                  {canCancel && (
                    <button className="btn btn-outline-danger btn-sm" onClick={() => setCancelTarget(donation)}>
                      <XCircle size={14} />
                      Cancel listing
                    </button>
                  )}
                  {donation.reference && (
                    <Link to="/app/expiry" className="btn btn-ghost btn-sm">
                      Expiry watch <ArrowRight size={13} />
                    </Link>
                  )}
                </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {cancelTarget && (
        <Modal
          title={`Cancel ${cancelTarget.reference}?`}
          subtitle={cancelTarget.foodName}
          onClose={() => (cancelling ? null : setCancelTarget(null))}
        >
          <div className="alert alert-warning" style={{ marginBottom: 16 }}>
            <XCircle size={16} style={{ flexShrink: 0 }} />
            <span>
              This removes the listing from the marketplace and cancels any pending requests. This cannot
              be undone.
            </span>
          </div>
          <p className="small muted">
            Available portions: {cancelTarget.availableQty}. Reserved portions must be completed or
            cancelled through the collections queue first.
          </p>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setCancelTarget(null)} disabled={cancelling}>
              Keep listing
            </button>
            <button className="btn btn-danger" onClick={confirmCancel} disabled={cancelling}>
              {cancelling ? (
                <>
                  <span className="btn-spinner" /> Cancelling…
                </>
              ) : (
                'Yes, cancel it'
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
