import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { fmtDateTime, plural } from '../../lib/format';
import { AnimatePresence, motion } from 'motion/react';
import {
  AnimatedCheck,
  MagneticButton,
  SpotlightTiltCard,
  SPRING_SNAPPY,
  SPRING_TACTILE,
} from '../../components/Motion';
import {
  CheckItem,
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

export default function Collections() {
  const { success, error: toastError } = useToast();
  const [collections, setCollections] = useState(null);
  const [error, setError] = useState('');
  const [handover, setHandover] = useState(null);
  const [checks, setChecks] = useState({ packed: false, verified: false, contact: false });
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [handoverDone, setHandoverDone] = useState(false);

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
  const allChecked = checks.packed && checks.verified && checks.contact;

  const openHandover = (collection) => {
    setHandoverDone(false);
    setChecks({ packed: false, verified: false, contact: false });
    setHandover(collection);
  };

  const completeHandover = async () => {
    if (!handover) return;
    setBusy(true);
    try {
      await api.post(`/collections/${handover.id}/complete`, {});
      setHandoverDone(true);
      const refId = handover.id;
      setCollections((prev) =>
        (prev || []).map((item) =>
          item.id === refId ? { ...item, status: 'completed', completedAt: Math.floor(Date.now() / 1000) } : item
        )
      );
      success(`${handover.reference} completed. ${plural(handover.quantity, 'portion')} reached ${handover.ngoName}.`);
      setTimeout(() => {
        setHandover(null);
        setHandoverDone(false);
        load();
        window.dispatchEvent(new Event('mc:refresh'));
      }, 380);
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const cancelCollection = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await api.post(`/collections/${cancelTarget.id}/cancel`, { reason: reason.trim() });
      success(`${cancelTarget.reference} was cancelled. The portions returned to availability.`);
      setCancelTarget(null);
      setReason('');
      load();
      window.dispatchEvent(new Event('mc:refresh'));
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHead
        title="Collections"
        sub="Every accepted request becomes a handover in a fair, first-accepted-first-served queue. Complete the collection at the front before the ones behind it."
        actions={
          <Link to="/app/requests" className="btn btn-secondary">
            <ClipboardCheck size={15} />
            Requests
          </Link>
        }
      />

      {error && (
        <ErrorState
          title="Could not load collections"
          message={error}
          onRetry={load}
        />
      )}

      {!collections && !error && (
        <div className="stack" style={{ '--stack-gap': 12 }}>
          <SkeletonCard height={220} lines={3} />
          <SkeletonRow height={76} />
          <SkeletonRow height={76} />
          <SkeletonRow height={76} />
        </div>
      )}

      {collections && (
        <>
          {next ? (
            <SpotlightTiltCard
              className="next-collection-panel clay-forest"
              glowColor="rgba(5, 150, 105, 0.22)"
              maxTilt={2.5}
            >
              <div>
                <span className="nc-kicker">
                  <ClipboardCheck size={14} />
                  Next in queue · <span className="mono-code">#1</span>
                </span>
                <h2>{next.foodName}</h2>
                <p className="nc-sub">
                  For {next.ngoName} · {plural(next.quantity, 'portion')} · Request{' '}
                  <span className="mono-code">{next.requestReference}</span>
                </p>
                <div className="nc-facts">
                  <div className="nc-fact">
                    <div className="f-label">Collect by</div>
                    <div className="f-value mono-code">{fmtDateTime(next.deadlineAt)}</div>
                  </div>
                  <div className="nc-fact">
                    <div className="f-label">Pickup</div>
                    <div className="f-value" style={{ maxWidth: 240 }}>
                      {next.pickupAddress}
                    </div>
                  </div>
                  <div className="nc-fact">
                    <div className="f-label">Contact</div>
                    <div className="f-value">{next.ngoContact}</div>
                  </div>
                  <div className="nc-fact">
                    <div className="f-label">Phone</div>
                    <div className="f-value mono-code">{next.ngoPhone}</div>
                  </div>
                </div>
              </div>
              <div className="nc-side">
                <Countdown deadlineAt={next.deadlineAt} />
                <MagneticButton strength={5}>
                  <button className="btn btn-soft" onClick={() => openHandover(next)}>
                    <CheckCircle2 size={16} />
                    Record handover
                  </button>
                </MagneticButton>
                <button className="btn btn-secondary btn-sm" onClick={() => setCancelTarget(next)}>
                  <XCircle size={14} />
                  Cancel collection
                </button>
                <span className="nc-queue-note">
                  {pending.length === 1
                    ? 'This is the only collection waiting.'
                    : `${pending.length - 1} more waiting behind this one.`}
                </span>
              </div>
            </SpotlightTiltCard>
          ) : (
            <div className="next-collection-panel clay-forest">
              <div>
                <span className="nc-kicker">
                  <ShieldCheck size={14} />
                  All caught up
                </span>
                <h2>No collections are waiting.</h2>
                <p className="nc-sub">
                  Accepted requests appear here instantly. Until then, keep an eye on incoming requests
                  and expiring food.
                </p>
              </div>
              <div className="nc-side">
                <Link to="/app/requests" className="btn btn-soft">
                  Review requests <ArrowRight size={15} />
                </Link>
                <Link to="/app/expiry" className="btn btn-secondary btn-sm">
                  Expiry watch
                </Link>
              </div>
            </div>
          )}

          {pending.length > 0 && (
            <div className="stack" style={{ '--stack-gap': 10, marginBottom: 22 }}>
              <AnimatePresence mode="popLayout">
                {pending.map((collection) => {
                  const isFront = next && collection.id === next.id;
                  return (
                    <motion.div
                      layout="position"
                      className="collection-row card"
                      key={collection.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{ ...SPRING_TACTILE, layout: SPRING_SNAPPY }}
                    >
                      <span className={`queue-badge mono-num ${isFront ? '' : 'later'}`}>
                        #{collection.position || '·'}
                      </span>
                      <div className="collection-main">
                        <div className="c-title">
                          {collection.foodName}{' '}
                          <span className="tiny muted mono-num" style={{ fontWeight: 500 }}>
                            · {collection.quantity} portions
                          </span>
                        </div>
                        <div className="c-sub">
                          <span>{collection.ngoName}</span>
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
                        <StatusBadge status="pending" label={isFront ? 'Ready to hand over' : 'Waiting'} />
                        <button
                          className="btn btn-soft btn-sm"
                          onClick={() => openHandover(collection)}
                          disabled={!isFront}
                          title={!isFront ? 'Complete the earlier collection first.' : undefined}
                        >
                          <CheckCircle2 size={14} /> Hand over
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setCancelTarget(collection)}>
                          Cancel
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}

          {pending.length === 0 && processed.length === 0 && (
            <div className="card">
              <EmptyState
                title="Your queue is empty"
                text="When you accept a request, the collection is queued here with everything you need for the handover."
                action={
                  <Link to="/app/requests" className="btn btn-primary">
                    <ClipboardCheck size={16} /> Go to requests
                  </Link>
                }
              />
            </div>
          )}

          {processed.length > 0 && (
            <>
              <div className="section-heading" style={{ marginBottom: 14 }}>
                <div>
                  <h2 style={{ fontSize: '1.3rem' }}>Recent handovers</h2>
                  <p>Completed, cancelled and expired collections keep their full record.</p>
                </div>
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
                          {collection.reference} · {collection.ngoName}
                        </div>
                      </div>
                    </div>
                    <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
                      {collection.status === 'completed' && collection.completedAt ? (
                        <span className="tiny muted">Completed {fmtDateTime(collection.completedAt)}</span>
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
        </>
      )}

      {handover && (
        <Modal
          title={`Hand over ${handover.reference}`}
          subtitle={`${handover.foodName} · ${handover.ngoName}`}
          onClose={() => (busy ? null : setHandover(null))}
        >
          <div className="handover-summary">
            <MiniThumb donation={handover} size={54} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{plural(handover.quantity, 'portion')} for {handover.ngoName}</div>
              <div className="tiny muted">
                Request {handover.requestReference} · Collect by {fmtDateTime(handover.deadlineAt)}
              </div>
            </div>
            <Countdown deadlineAt={handover.deadlineAt} />
          </div>

          <div className="detail-facts" style={{ marginBottom: 8 }}>
            <div className="fact">
              <div className="fact-label">
                <MapPin size={12} /> Pickup
              </div>
              <div className="fact-value">{handover.pickupAddress}</div>
            </div>
            <div className="fact">
              <div className="fact-label">
                <Phone size={12} /> NGO contact
              </div>
              <div className="fact-value">
                {handover.ngoContact} · {handover.ngoPhone}
              </div>
            </div>
          </div>

          {handover.notes && (
            <p className="small muted" style={{ marginBottom: 12 }}>
              NGO note: “{handover.notes}”
            </p>
          )}

          <div className="handover-checks">
            <CheckItem checked={checks.packed} onChange={(v) => setChecks((c) => ({ ...c, packed: v }))}>
              The food is packed, labelled and safe to transport.
            </CheckItem>
            <CheckItem checked={checks.verified} onChange={(v) => setChecks((c) => ({ ...c, verified: v }))}>
              The portion count is verified together with the NGO representative.
            </CheckItem>
            <CheckItem checked={checks.contact} onChange={(v) => setChecks((c) => ({ ...c, contact: v }))}>
              The handover is recorded and the request can be marked complete.
            </CheckItem>
          </div>

          {!handover.isNext && (
            <div className="alert alert-warning" style={{ marginBottom: 14 }}>
              <Clock size={16} style={{ flexShrink: 0 }} />
              <span>Please complete the earlier collection in the queue first.</span>
            </div>
          )}

          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setHandover(null)} disabled={busy || handoverDone}>
              Not yet
            </button>
            <button
              className="btn btn-primary"
              onClick={completeHandover}
              disabled={busy || handoverDone || !allChecked || !handover.isNext}
            >
              {handoverDone ? (
                <>
                  <AnimatedCheck size={16} strokeWidth={2.4} />
                  Handover recorded
                </>
              ) : busy ? (
                <>
                  <span className="btn-spinner" /> Recording…
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  Complete handover
                </>
              )}
            </button>
          </div>
        </Modal>
      )}

      {cancelTarget && (
        <Modal
          title={`Cancel ${cancelTarget.reference}?`}
          subtitle={`${cancelTarget.foodName} · ${cancelTarget.ngoName}`}
          onClose={() => (busy ? null : setCancelTarget(null))}
        >
          <div className="alert alert-warning" style={{ marginBottom: 16 }}>
            <XCircle size={16} style={{ flexShrink: 0 }} />
            <span>
              The reserved portions return to your listing as available food, and the NGO request is
              cancelled. Only cancel if the collection genuinely cannot happen.
            </span>
          </div>
          <div className="field">
            <label>Reason (optional)</label>
            <textarea
              className="textarea"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. The kitchen closed earlier than expected."
              maxLength={300}
            />
          </div>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setCancelTarget(null)} disabled={busy}>
              Keep collection
            </button>
            <button className="btn btn-danger" onClick={cancelCollection} disabled={busy}>
              {busy ? (
                <>
                  <span className="btn-spinner" /> Cancelling…
                </>
              ) : (
                'Cancel collection'
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
