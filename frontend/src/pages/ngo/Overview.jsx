import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Compass,
  HandHeart,
  Inbox,
  Package,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  categoryLabel,
  countdown,
  fmtNumber,
  greeting,
  plural,
} from '../../lib/format';
import { BowlArt } from '../../components/Art';
import { MiniBars } from '../../components/charts';
import {
  CountUp,
  FloatingArt,
  MagneticButton,
  SpotlightTiltCard,
  StaggerGroup,
  StaggerItem,
} from '../../components/Motion';
import {
  CategoryIcon,
  Countdown,
  ErrorState,
  MiniThumb,
  SkeletonOverview,
  StatCell,
  StatusBadge,
  UrgencyBadge,
} from '../../components/ui';

function SuitableThumb({ donation }) {
  return (
    <span className="suitable-thumb">
      {donation.imagePath ? (
        <img src={donation.imagePath} alt={donation.foodName} loading="lazy" />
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
          <CategoryIcon category={donation.category} size={24} />
        </span>
      )}
    </span>
  );
}

export default function NgoOverview() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const result = await api.get('/dashboard');
      setData(result);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <ErrorState
        title="Could not load your workspace"
        message={error}
        onRetry={load}
      />
    );
  }

  if (!data) return <SkeletonOverview />;

  const stats = data.stats || {};
  const suitable = data.suitableFood || [];
  const availableNow = data.availableNow || [];
  const recentRequests = data.recentRequests || [];
  const recentReceived = data.recentReceived || [];
  const weekly = data.weekly || [];
  const totalWeek = weekly.reduce((sum, row) => sum + (row.portions || 0), 0);
  const firstName = user.orgName.split(' ')[0];

  return (
    <StaggerGroup>
      <StaggerItem className="greeting-row">
        <div>
          <h1>
            {greeting()}, {firstName}
          </h1>
          <p className="greeting-sub">
            {availableNow.length
              ? `${availableNow.length} listings are ready to request right now.`
              : 'Fresh listings appear here as providers share their surplus.'}{' '}
            {stats.pendingRequests
              ? `${plural(stats.pendingRequests, 'request')} are still awaiting a decision.`
              : 'You have no requests waiting.'}
          </p>
        </div>
        <span className="date-chip">
          <CalendarDays size={14} />
          {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        </span>
      </StaggerItem>

      <StaggerItem className="ngo-hero">
        <SpotlightTiltCard
          className="discover-cta"
          glowColor="rgba(5, 150, 105, 0.14)"
          maxTilt={2.5}
        >
          <div className="cta-copy">
            <span className="cta-kicker">
              <Sparkles size={14} />
              Good food is closer than you think
            </span>
            <h2>Find the next meal for your community.</h2>
            <p>
              Browse surplus food nearby, sorted by what expires first. Request exactly the portions your
              service can use.
            </p>
            <div className="hero-telemetry">
              <span className="hero-telemetry-pill warm">
                <Clock size={12} /> Sorted by deadline
              </span>
              <span className="hero-telemetry-pill warm">
                <ShieldCheck size={12} /> Verified kitchens
              </span>
            </div>
          </div>
          <div className="cta-actions">
            <MagneticButton strength={6}>
              <Link to="/app/discover" className="btn btn-primary btn-gloss">
                <Compass size={16} />
                Discover food
              </Link>
            </MagneticButton>
          </div>
          <div className="cta-art">
            <FloatingArt amplitude={7} duration={5}>
              <BowlArt />
            </FloatingArt>
          </div>
        </SpotlightTiltCard>

        <div className="ov-side">
          <div className="pipeline-card clay">
            <div className="panel-head" style={{ marginBottom: 2 }}>
              <span className="panel-title">Your request pipeline</span>
              <Link to="/app/requests" className="panel-link">
                All <ArrowRight size={13} />
              </Link>
            </div>
            <div className="pipeline">
              <div className="pipeline-step">
                <span className="p-count">
                  <CountUp value={stats.pendingRequests || 0} formatter={fmtNumber} />
                </span>
                <span className="p-label">Pending</span>
              </div>
              <ArrowRight size={14} className="pipeline-arrow" />
              <div className="pipeline-step">
                <span className="p-count">
                  <CountUp value={stats.acceptedRequests || 0} formatter={fmtNumber} />
                </span>
                <span className="p-label">Accepted</span>
              </div>
              <ArrowRight size={14} className="pipeline-arrow" />
              <div className="pipeline-step">
                <span className="p-count">
                  <CountUp value={stats.upcomingCollections || 0} formatter={fmtNumber} />
                </span>
                <span className="p-label">Collections</span>
              </div>
            </div>
            <p className="tiny muted" style={{ marginTop: 12 }}>
              Requests are reviewed by providers in priority order, so urgent needs move first.
            </p>
          </div>

          <div className="next-collection-card clay">
            <div className="panel-head" style={{ marginBottom: 4 }}>
              <span className="panel-title">Next collection</span>
              <Link to="/app/collections" className="panel-link">
                Details <ArrowRight size={13} />
              </Link>
            </div>
            {data.nextCollection ? (
              <>
                <span className="nc-title">{data.nextCollection.foodName}</span>
                <span className="nc-meta">
                  {data.nextCollection.providerName} · {plural(data.nextCollection.quantity, 'portion')} ·{' '}
                  <Countdown deadlineAt={data.nextCollection.deadlineAt} />
                </span>
                <div className="rail-steps" aria-hidden="true">
                  <div className="rail-step">
                    <span className="rail-dot done" />
                    <span className="rail-line done" />
                  </div>
                  <div className="rail-step">
                    <span className="rail-dot now" />
                    <span className="rail-line" />
                  </div>
                  <div className="rail-step" style={{ flex: '0 0 auto' }}>
                    <span className="rail-dot" />
                  </div>
                </div>
                <Link to="/app/collections" className="btn btn-soft btn-sm">
                  <ClipboardCheck size={14} /> View collection
                </Link>
              </>
            ) : (
              <p className="small muted">
                No collections planned. Once a provider accepts your request, it appears here.
              </p>
            )}
          </div>
        </div>
      </StaggerItem>

      {suitable.length > 0 && (
        <StaggerItem style={{ marginBottom: 18 }}>
          <div className="panel-head">
            <span className="panel-title">
              <Sparkles size={14} style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--botanical)' }} />
              Picked for your kitchen
            </span>
            <Link to="/app/discover" className="panel-link">
              Browse all <ArrowRight size={13} />
            </Link>
          </div>
          <div className="suitable-strip">
            {suitable.map((donation) => {
              const left = countdown(donation.deadlineAt);
              return (
                <Link to={`/app/food/${donation.id}`} className="suitable-card" key={donation.id}>
                  <SuitableThumb donation={donation} />
                  <div className="suitable-info">
                    <span className="suitable-name">{donation.foodName}</span>
                    <span className="suitable-sub">
                      {categoryLabel(donation.category)} · {donation.availableQty} portions
                    </span>
                    <span className={`countdown ${left.tone}`} style={{ fontSize: '.72rem' }}>
                      {left.text}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </StaggerItem>
      )}

      <StaggerItem className="stat-strip">
        <StatCell
          label="Pending requests"
          value={stats.pendingRequests || 0}
          note="waiting for providers"
          icon={<Inbox size={13} />}
        />
        <StatCell
          label="Accepted requests"
          value={stats.acceptedRequests || 0}
          note="in progress"
          icon={<HandHeart size={13} />}
        />
        <StatCell
          label="Upcoming collections"
          value={stats.upcomingCollections || 0}
          note="ready to collect"
          icon={<ClipboardCheck size={13} />}
        />
        <StatCell
          label="Portions received"
          value={<CountUp value={stats.receivedPortions || 0} formatter={fmtNumber} />}
          note={`${stats.completedCollections || 0} completed collections`}
          icon={<UtensilsCrossed size={13} />}
        />
      </StaggerItem>

      <StaggerItem className="ov-lower">
        <div className="card card-pad">
          <div className="panel-head">
            <span className="panel-title">Available now</span>
            <Link to="/app/discover" className="panel-link">
              Discover <ArrowRight size={13} />
            </Link>
          </div>
          {availableNow.length ? (
            <div className="attention-list">
              {availableNow.slice(0, 5).map((donation) => (
                <Link
                  to={`/app/food/${donation.id}`}
                  className="attention-row"
                  key={donation.id}
                  style={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <MiniThumb donation={donation} />
                  <div className="attention-info">
                    <div className="name">{donation.foodName}</div>
                    <div className="sub">
                      {donation.providerName} · {donation.availableQty} portions
                    </div>
                  </div>
                  <span className={`countdown ${countdown(donation.deadlineAt).tone}`}>
                    {countdown(donation.deadlineAt).text}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="activity-empty">
              No food is listed right now. New surplus appears here the moment a provider shares it.
            </div>
          )}
        </div>

        <div className="card card-pad">
          <div className="panel-head">
            <span className="panel-title">Recent requests</span>
            <Link to="/app/requests" className="panel-link">
              All <ArrowRight size={13} />
            </Link>
          </div>
          {recentRequests.length ? (
            <div className="stack" style={{ '--stack-gap': 0 }}>
              {recentRequests.slice(0, 5).map((request) => (
                <div className="mini-request" key={request.id}>
                  <UrgencyBadge urgency={request.urgency} />
                  <span
                    className="grow"
                    style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  >
                    {request.foodName}
                  </span>
                  <span className="mini-qty mono-num">{request.requestedQty}</span>
                  <StatusBadge status={request.status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="activity-empty">
              You have not requested food yet. Find something nearby and ask for what you need.
            </div>
          )}
        </div>

        <div className="card card-pad">
          <div className="panel-head">
            <span className="panel-title">Portions received</span>
            <span className="tiny muted">last 6 weeks</span>
          </div>
          <div className="row" style={{ alignItems: 'baseline', gap: 6 }}>
            <span className="pulse-number">
              <CountUp value={totalWeek} formatter={fmtNumber} />
            </span>
            <span className="small muted">portions</span>
          </div>
          <MiniBars data={weekly} />
          <Link to="/app/impact" className="panel-link" style={{ marginTop: 12 }}>
            Full impact <ArrowRight size={13} />
          </Link>
        </div>
      </StaggerItem>

      {recentReceived.length > 0 && (
        <StaggerItem className="card card-pad" style={{ marginTop: 18 }}>
          <div className="panel-head">
            <span className="panel-title">Recently received</span>
            <Link to="/app/history" className="panel-link">
              History <ArrowRight size={13} />
            </Link>
          </div>
          {recentReceived.map((row) => (
            <div className="received-row" key={row.collectionId}>
              <span className="icon-bubble lime" style={{ width: 36, height: 36, borderRadius: 12 }}>
                <Package size={15} />
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: '.87rem' }}>{row.foodName}</div>
                <div className="tiny muted">
                  {row.providerName} · <span className="mono-code">{row.reference}</span>
                </div>
              </div>
              <span className="received-qty mono-num">+{row.quantity}</span>
            </div>
          ))}
        </StaggerItem>
      )}
    </StaggerGroup>
  );
}
