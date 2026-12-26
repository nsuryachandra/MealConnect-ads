import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardCheck,
  Clock,
  Mail,
  MapPin,
  Navigation,
  Package,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../../lib/api';
import { collectionPrefLabel, fmtDateTime, plural } from '../../lib/format';
import { MagneticButton, SpotlightTiltCard } from '../../components/Motion';
import {
  Countdown,
  EmptyState,
  ErrorState,
  MiniThumb,
  Modal,
  PageHead,
  SkeletonCard,
  SkeletonRow,
  StatusBadge,
} from '../../components/ui';

export default function NgoCollections() {
  const [collections, setCollections] = useState(null);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api.get('/collections');
      setCollections(data.collections || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener('mc:refresh', refresh);
    const timer = setInterval(load, 60000);
    return () => {
      window.removeEventListener('mc:refresh', refresh);
      clearInterval(timer);
    };
  }, [load]);

  const pending = useMemo(
    () => (collections || []).filter((item) => item.status === 'pending'),
    [collections]
  );
  const processed = useMemo(
    () => (collections || []).filter((item) => item.status !== 'pending'),
    [collections]
  );
  const next = pending.find((item) => item.isNext) || pending[0] || null;

  if (error) {
    return (
      <ErrorState
        title="Could not load collections"
        message={error}
        onRetry={load}
      />
    );
  }

  if (!collections) {
    return (
      <div className="stack" style={{ '--stack-gap': 12 }}>
        <SkeletonCard height={220} lines={3} />
        <SkeletonRow height={76} />
        <SkeletonRow height={76} />
      </div>
    );
  }

  return (
    <div>
      <PageHead
        title="Collections"
        sub="Everything you need for the pickup: address, timing, and the provider’s contact. The provider records the handover when you arrive."
        actions={
          <Link to="/app/discover" className="btn btn-secondary">
            <Package size={15} /> Find more food
          </Link>
        }
      />

      {next ? (
        <SpotlightTiltCard
          className="next-collection-panel clay-forest"
          glowColor="rgba(5, 150, 105, 0.22)"
          maxTilt={2.5}
        >
          <div>
            <span className="nc-kicker">
              <ClipboardCheck size={14} />
              Next pickup
            </span>
            <h2>{next.foodName}</h2>
            <p className="nc-sub">
              From {next.providerName} · {plural(next.quantity, 'portion')} · Request{' '}
              <span className="mono-code">{next.requestReference}</span>
            </p>
            <div className="nc-facts">
              <div className="nc-fact">
                <div className="f-label">Collect by</div>
                <div className="f-value mono-code">{fmtDateTime(next.deadlineAt)}</div>
              </div>
              <div className="nc-fact">
                <div className="f-label">Pickup address</div>
                <div className="f-value" style={{ maxWidth: 250 }}>
                  {next.pickupAddress}
                </div>
              </div>
              <div className="nc-fact">
                <div className="f-label">Provider contact</div>
                <div className="f-value">{next.providerContact || next.providerName}</div>
              </div>
              <div className="nc-fact">
                <div className="f-label">Phone</div>
                <div className="f-value mono-code">{next.providerPhone || '—'}</div>
              </div>
            </div>
          </div>
          <div className="nc-side">
            <Countdown deadlineAt={next.deadlineAt} />
            {next.providerPhone && (
              <MagneticButton strength={5}>
                <a className="btn btn-soft" href={`tel:${next.providerPhone}`}>
                  <Phone size={15} /> Call provider
                </a>
              </MagneticButton>
            )}
            <a
              className="btn btn-secondary btn-sm"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(next.pickupAddress)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Navigation size={14} /> Get directions
            </a>
            <button className="btn btn-secondary btn-sm" onClick={() => setDetail(next)}>
              Pickup details
            </button>
            <span className="nc-queue-note">
              Bring your own containers and ask for {next.providerContact || 'the contact'}.
            </span>
          </div>
        </SpotlightTiltCard>
      ) : (
        <div className="next-collection-panel clay-forest">
          <div>
            <span className="nc-kicker">
              <ShieldCheck size={14} />
              Nothing scheduled
            </span>
            <h2>No pickups planned yet.</h2>
            <p className="nc-sub">
              When a provider accepts one of your requests, the collection appears here with the address and
              timing.
            </p>
          </div>
          <div className="nc-side">
            <Link to="/app/discover" className="btn btn-soft">
              Discover food <ArrowRight size={15} />
            </Link>
            <Link to="/app/requests" className="btn btn-secondary btn-sm">
              My requests
            </Link>
          </div>
        </div>
      )}

      {pending.length > 0 && (
        <div className="stack" style={{ '--stack-gap': 10, marginBottom: 22, marginTop: 18 }}>
          {pending.map((collection) => {
            const isNext = next && collection.id === next.id;
            return (
              <div className="collection-row card" key={collection.id}>
                <MiniThumb donation={collection} size={44} />
                <div className="collection-main">
                    <div className="c-title">
                      {collection.foodName}{' '}
                      <span className="tiny muted mono-num" style={{ fontWeight: 500 }}>
                        · {collection.quantity} portions
                      </span>
                    </div>
                    <div className="c-sub">
                      <span>{collection.providerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="mono-code">{collection.reference}</span>
                      <span aria-hidden="true">·</span>
                      <span className="row mono-code" style={{ gap: 4 }}>
                        <Clock size={11} /> {fmtDateTime(collection.deadlineAt)}
                      </span>
                    <span className="row" style={{ gap: 4 }}>
                      <MapPin size={11} /> {collection.pickupAddress}
                    </span>
                  </div>
                </div>
                <div className="collection-side">
                  <StatusBadge status="pending" label={isNext ? 'Ready to collect' : 'Scheduled'} />
                  <button className="btn btn-soft btn-sm" onClick={() => setDetail(collection)}>
                    Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pending.length === 0 && processed.length === 0 && (
        <div className="card">
          <EmptyState
            title="No collections yet"
            text="Request food from a nearby provider. Once accepted, your pickup plan appears here."
            action={
              <Link to="/app/discover" className="btn btn-primary">
                <Package size={16} /> Discover food
              </Link>
            }
          />
        </div>
      )}

      {processed.length > 0 && (
        <>
          <div className="section-heading" style={{ marginBottom: 14 }}>
            <div>
              <h2 style={{ fontSize: '1.3rem' }}>Past collections</h2>
              <p>Completed and closed pickups stay here for your records.</p>
            </div>
            <Link to="/app/history" className="panel-link">
              Received history <ArrowRight size={13} />
            </Link>
          </div>
          <div className="stack" style={{ '--stack-gap': 10 }}>
            {processed.map((collection) => (
              <div className="exception-row" key={collection.id}>
                <div className="row" style={{ gap: 10 }}>
                  <MiniThumb donation={collection} size={38} />
                  <div>
                    <strong>{collection.foodName}</strong>{' '}
                    <span className="tiny">· {collection.quantity} portions</span>
                    <div className="tiny muted">
                      <span className="mono-code">{collection.reference}</span> · {collection.providerName}
                    </div>
                  </div>
                </div>
                <span style={{ marginLeft: 'auto' }} className="row">
                  {collection.status === 'completed' && collection.completedAt ? (
                    <span className="tiny muted">Collected {fmtDateTime(collection.completedAt)}</span>
                  ) : collection.cancelReason ? (
                    <span className="tiny muted">Reason: {collection.cancelReason}</span>
                  ) : null}
                  <StatusBadge status={collection.status} />
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="alert alert-info" style={{ marginTop: 18 }}>
        <XCircle size={16} style={{ flexShrink: 0 }} />
        <span>
          Can’t make the pickup? Contact the provider as early as possible on the number above so they can
          pass the food to another organisation.
        </span>
      </div>

      {detail && (
        <Modal
          title={`Collection ${detail.reference}`}
          subtitle={`${detail.foodName} · ${plural(detail.quantity, 'portion')}`}
          onClose={() => setDetail(null)}
        >
          <div className="handover-summary">
            <MiniThumb donation={detail} size={54} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{detail.providerName}</div>
              <div className="tiny muted">
                Request {detail.requestReference} · Collect by {fmtDateTime(detail.deadlineAt)}
              </div>
            </div>
            <Countdown deadlineAt={detail.deadlineAt} />
          </div>

          <div className="detail-facts" style={{ marginBottom: 12 }}>
            <div className="fact">
              <div className="fact-label">
                <MapPin size={12} /> Pickup address
              </div>
              <div className="fact-value">{detail.pickupAddress}</div>
            </div>
            <div className="fact">
              <div className="fact-label">
                <Phone size={12} /> Contact
              </div>
              <div className="fact-value">
                {detail.providerContact || detail.providerName}
                {detail.providerPhone ? ` · ${detail.providerPhone}` : ''}
              </div>
            </div>
            <div className="fact">
              <div className="fact-label">
                <Clock size={12} /> Collection preference
              </div>
              <div className="fact-value">{collectionPrefLabel(detail.collectionPref) || 'Not specified'}</div>
            </div>
            <div className="fact">
              <div className="fact-label">
                <Mail size={12} /> Email
              </div>
              <div className="fact-value">{detail.providerEmail || 'Not provided'}</div>
            </div>
          </div>

          {detail.pickupNotes && (
            <div className="alert alert-info" style={{ marginBottom: 12 }}>
              <MapPin size={15} style={{ flexShrink: 0 }} />
              <span>
                <b>Pickup notes:</b> {detail.pickupNotes}
              </span>
            </div>
          )}
          {detail.notes && (
            <p className="small muted" style={{ marginBottom: 12 }}>
              Your note to the provider: “{detail.notes}”
            </p>
          )}

          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setDetail(null)}>
              Close
            </button>
            {detail.providerPhone && (
              <a className="btn btn-primary" href={`tel:${detail.providerPhone}`}>
                <Phone size={15} /> Call provider
              </a>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
