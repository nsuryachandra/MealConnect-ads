import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Hourglass, RefreshCw, Timer, TriangleAlert } from 'lucide-react';
import { api } from '../../lib/api';
import { categoryLabel, fmtDateTime, fmtNumber, plural } from '../../lib/format';
import { StaggerGroup, StaggerItem } from '../../components/Motion';
import {
  Countdown,
  ErrorState,
  MiniThumb,
  PageHead,
  SkeletonCard,
} from '../../components/ui';

export default function Expiry() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setRefreshing(true);
    try {
      const result = await api.get('/expiry');
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error && !data) {
    return (
      <ErrorState
        title="Could not check deadlines"
        message={error}
        onRetry={load}
      />
    );
  }
  if (!data) {
    return (
      <div className="expiry-grid">
        <SkeletonCard height={240} lines={4} />
        <SkeletonCard height={240} lines={4} />
        <SkeletonCard height={240} lines={4} />
      </div>
    );
  }

  const totalUrgent = data.within1.length + data.within3.length;

  return (
    <StaggerGroup>
      <StaggerItem>
        <PageHead
          title="Expiry watch"
          sub="The shortest shelf life comes first. Nudge NGOs, accept a request, or adjust what is left before the window closes."
          actions={
            <button className="btn btn-secondary" onClick={load} disabled={refreshing}>
              <RefreshCw size={15} style={refreshing ? { animation: 'spin .8s linear infinite' } : undefined} />
              Refresh
            </button>
          }
        />
      </StaggerItem>

      <StaggerItem className="row wrap" style={{ gap: 8, marginBottom: 18 }}>
        <span className="badge badge-expiring">
          <Timer size={12} />
          <span className="mono-num">{plural(totalUrgent, 'listing')}</span> inside the next 3 hours
        </span>
        <span className="badge badge-expired">
          <TriangleAlert size={12} />
          <span className="mono-num">{plural(data.expired.length, 'expired listing')}</span> to review
        </span>
        <span className="tiny muted">
          Countdowns update each time this page refreshes.
        </span>
      </StaggerItem>

      <StaggerItem className="expiry-grid">
        <div className="expiry-col card">
          <div className="expiry-col-head">
            <span className="expiry-col-title">
              {data.within1.length > 0 ? (
                <span className="live-beacon live-beacon--urgent" aria-hidden="true" />
              ) : (
                <span className="expiry-dot red" />
              )}
              Within 1 hour
            </span>
            <span className="expiry-count mono-num">{data.within1.length}</span>
          </div>
          {data.within1.length ? (
            <div className="expiry-items">
              {data.within1.map((donation) => (
                <div className="expiry-item" key={donation.id}>
                  <MiniThumb donation={donation} />
                  <div className="expiry-info">
                    <div className="name">{donation.foodName}</div>
                    <div className="meta">
                      <span className="mono-num">{fmtNumber(donation.availableQty)}</span> available · {categoryLabel(donation.category)}
                    </div>
                    <Countdown deadlineAt={donation.deadlineAt} />
                  </div>
                  <div className="expiry-item-actions">
                    <Link
                      to={`/app/donations?q=${encodeURIComponent(donation.reference)}`}
                      className="btn btn-secondary btn-sm"
                      title="Open listing"
                    >
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-mini">Nothing expires within the hour.</div>
          )}
        </div>

        <div className="expiry-col card">
          <div className="expiry-col-head">
            <span className="expiry-col-title">
              <span className="expiry-dot amber" /> Within 3 hours
            </span>
            <span className="expiry-count mono-num">{data.within3.length}</span>
          </div>
          {data.within3.length ? (
            <div className="expiry-items">
              {data.within3.map((donation) => (
                <div className="expiry-item" key={donation.id}>
                  <MiniThumb donation={donation} />
                  <div className="expiry-info">
                    <div className="name">{donation.foodName}</div>
                    <div className="meta">
                      <span className="mono-num">{fmtNumber(donation.availableQty)}</span> available · {categoryLabel(donation.category)}
                    </div>
                    <Countdown deadlineAt={donation.deadlineAt} />
                  </div>
                  <div className="expiry-item-actions">
                    <Link
                      to={`/app/donations?q=${encodeURIComponent(donation.reference)}`}
                      className="btn btn-secondary btn-sm"
                      title="Open listing"
                    >
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-mini">The next three hours look calm.</div>
          )}
        </div>

        <div className="expiry-col card">
          <div className="expiry-col-head">
            <span className="expiry-col-title">
              <span className="expiry-dot calm" /> Later
            </span>
            <span className="expiry-count mono-num">{data.later.length}</span>
          </div>
          {data.later.length ? (
            <div className="expiry-items">
              {data.later.map((donation) => (
                <div className="expiry-item" key={donation.id}>
                  <MiniThumb donation={donation} />
                  <div className="expiry-info">
                    <div className="name">{donation.foodName}</div>
                    <div className="meta">
                      <span className="mono-num">{fmtNumber(donation.availableQty)}</span> available · <span className="mono-code">{fmtDateTime(donation.deadlineAt)}</span>
                    </div>
                  </div>
                  <div className="expiry-item-actions">
                    <Link
                      to={`/app/donations?q=${encodeURIComponent(donation.reference)}`}
                      className="btn btn-secondary btn-sm"
                      title="Open listing"
                    >
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-mini">No listings with a later deadline.</div>
          )}
        </div>
      </StaggerItem>

      <StaggerItem className="expired-panel card">
        <div className="panel-head">
          <span className="panel-title">
            <TriangleAlert size={15} style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--muted)' }} />
            Recently expired
          </span>
          <span className="tiny muted">Uncollected portions are kept in the record, never hidden.</span>
        </div>
        {data.expired.length ? (
          <div>
            {data.expired.map((donation) => (
              <div className="expired-row" key={donation.id}>
                <MiniThumb donation={donation} size={38} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ color: 'var(--ink)' }}>{donation.foodName}</strong>
                  <div className="tiny">
                    <span className="mono-code">{donation.reference}</span> · deadline <span className="mono-code">{fmtDateTime(donation.deadlineAt)}</span>
                  </div>
                </div>
                <span className="mono-num">{fmtNumber(donation.expiredQty)} portions expired</span>
                <span className="badge badge-expired">Expired</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="activity-empty">Nothing has expired. Every shared portion found a home.</div>
        )}
      </StaggerItem>

      <div className="alert alert-info" style={{ marginTop: 18 }}>
        <Hourglass size={16} style={{ flexShrink: 0 }} />
        <span>
          When a deadline passes, remaining portions are automatically marked as expired and removed from
          the marketplace. The record stays visible here and in your impact history.
        </span>
      </div>

      <div className="row" style={{ marginTop: 18, gap: 10 }}>
        <Link to="/app/requests" className="btn btn-primary btn-sm">
          <Clock size={14} /> Review pending requests
        </Link>
        <Link to="/app/donate" className="btn btn-secondary btn-sm">
          Share something new
        </Link>
      </div>
    </StaggerGroup>
  );
}
