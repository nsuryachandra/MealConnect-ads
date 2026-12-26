import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Inbox,
  Leaf,
  Package,
  PlusCircle,
  ShieldCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { categoryLabel, countdown, fmtNumber, greeting, plural } from '../../lib/format';
import { DonationBag } from '../../components/Art';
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
  Countdown,
  ErrorState,
  MiniThumb,
  SkeletonOverview,
  StatCell,
  StatusBadge,
  UrgencyBadge,
} from '../../components/ui';

export default function ProviderOverview() {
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
  const attention = data.attention || [];
  const topRequests = data.topRequests || [];
  const recentDonations = data.recentDonations || [];
  const weekly = data.weekly || [];
  const totalWeek = weekly.reduce((sum, row) => sum + (row.portions || 0), 0);
  const next = data.nextCollection;
  const firstName = user.orgName.split(' ')[0];

  return (
    <StaggerGroup>
      <StaggerItem className="greeting-row">
        <div>
          <h1>
            {greeting()}, {firstName}
          </h1>
          <p className="greeting-sub">
            Here is what is moving today. {stats.availablePortions || 0} portions are ready to be
            claimed, and {stats.incomingRequests || 0} requests are waiting for your answer.
          </p>
        </div>
        <span className="date-chip">
          <CalendarDays size={14} />
          {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        </span>
      </StaggerItem>

      <StaggerItem className="ov-hero">
        <SpotlightTiltCard
          className="donate-cta clay-forest"
          glowColor="rgba(5, 150, 105, 0.2)"
          maxTilt={2.8}
        >
          <div className="cta-copy">
            <span className="cta-kicker">
              <Leaf size={14} />
              Tonight's surplus, tonight's supper
            </span>
            <h2>Turn today's surplus into someone's dinner.</h2>
            <p>
              Share what is ready in your kitchen. Nearby community kitchens are looking for exactly this,
              and every portion has a clock.
            </p>
            <div className="hero-telemetry">
              <span className="hero-telemetry-pill">
                <Clock size={12} /> Expiry-first queue
              </span>
              <span className="hero-telemetry-pill">
                <ShieldCheck size={12} /> Priority NGO matching
              </span>
            </div>
          </div>
          <div className="cta-actions">
            <MagneticButton strength={6}>
              <Link to="/app/donate" className="btn btn-soft btn-gloss">
                <PlusCircle size={16} />
                Share surplus food
              </Link>
            </MagneticButton>
          </div>
          <div className="cta-art">
            <FloatingArt amplitude={7} duration={5}>
              <DonationBag />
            </FloatingArt>
          </div>
        </SpotlightTiltCard>

        <div className="ov-side">
          <div className="pulse-card clay">
            <div className="pulse-head">
              <span className="panel-title">Portions ready now</span>
              <span className="badge badge-available">
                <span className="live-beacon" aria-hidden="true" />
                Live
              </span>
            </div>
            <div className="pulse-number">
              <CountUp value={stats.availablePortions || 0} formatter={fmtNumber} /> <span className="unit">portions</span>
            </div>
            <div className="stack" style={{ '--stack-gap': 0, marginTop: 10 }}>
              {topRequests.slice(0, 3).map((request) => (
                <div className="mini-request" key={request.id}>
                  <UrgencyBadge urgency={request.urgency} />
                  <span className="grow" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {request.ngoName}
                  </span>
                  <span className="mini-qty mono-num">{request.requestedQty}</span>
                </div>
              ))}
              {topRequests.length === 0 && (
                <p className="small muted" style={{ marginTop: 8 }}>
                  No pending requests right now. New needs will appear here.
                </p>
              )}
            </div>
          </div>

          <div className="next-collection-card clay">
            <div className="panel-head" style={{ marginBottom: 4 }}>
              <span className="panel-title">Next collection</span>
              <Link to="/app/collections" className="panel-link">
                Queue <ArrowRight size={13} />
              </Link>
            </div>
            {next ? (
              <>
                <span className="nc-title">{next.foodName}</span>
                <span className="nc-meta">
                  {next.ngoName} · {plural(next.quantity, 'portion')} ·{' '}
                  <Countdown deadlineAt={next.deadlineAt} />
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
                <Link to="/app/collections" className="btn btn-soft btn-sm" style={{ marginTop: 6 }}>
                  <ClipboardCheck size={14} />
                  Open the queue
                </Link>
              </>
            ) : (
              <p className="small muted">
                Nothing is waiting for handover. Accepted requests appear here automatically.
              </p>
            )}
          </div>
        </div>
      </StaggerItem>

      <StaggerItem className="stat-strip">
        <StatCell
          label="Active listings"
          value={stats.activeDonations || 0}
          note="still open for requests"
          icon={<Package size={13} />}
        />
        <StatCell
          label="Incoming requests"
          value={stats.incomingRequests || 0}
          note={
            stats.urgentRequests
              ? `${stats.urgentRequests} marked high or critical`
              : 'nothing urgent right now'
          }
          icon={<Inbox size={13} />}
        />
        <StatCell
          label="Upcoming collections"
          value={stats.upcomingCollections || 0}
          note="in your handover queue"
          icon={<ClipboardCheck size={13} />}
        />
        <StatCell
          label="Portions completed"
          value={<CountUp value={stats.completedPortions || 0} formatter={fmtNumber} />}
          note="shared with people so far"
          icon={<UtensilsCrossed size={13} />}
        />
      </StaggerItem>

      <StaggerItem className="ov-lower">
        <div className="card card-pad">
          <div className="panel-head">
            <span className="panel-title">Needs a nudge</span>
            <Link to="/app/expiry" className="panel-link">
              Expiry watch <ArrowRight size={13} />
            </Link>
          </div>
          {attention.length ? (
            <div className="attention-list">
              {attention.map((donation) => {
                const left = countdown(donation.deadlineAt);
                return (
                  <div className="attention-row" key={donation.id}>
                    <MiniThumb donation={donation} />
                    <div className="attention-info">
                      <div className="name">{donation.foodName}</div>
                      <div className="sub">
                        {plural(donation.availableQty, 'portion')} · {categoryLabel(donation.category)}
                      </div>
                    </div>
                    <span className={`countdown ${left.tone}`}>{left.text}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="activity-empty">
              All clear. Nothing expires in the next three hours.
            </div>
          )}
        </div>

        <div className="card card-pad">
          <div className="panel-head">
            <span className="panel-title">Portions collected</span>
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

        <div className="card card-pad">
          <div className="panel-head">
            <span className="panel-title">Latest listings</span>
            <Link to="/app/donations" className="panel-link">
              All <ArrowRight size={13} />
            </Link>
          </div>
          {recentDonations.length ? (
            <div className="mini-donation-list">
              {recentDonations.map((donation) => (
                <div className="mini-donation" key={donation.id}>
                  <MiniThumb donation={donation} size={40} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: '.83rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {donation.foodName}
                    </div>
                    <div className="tiny muted">
                      <span className="mono-code">{donation.reference}</span> · {donation.totalQty} portions
                    </div>
                  </div>
                  <StatusBadge status={donation.displayStatus} />
                </div>
              ))}
            </div>
          ) : (
            <p className="small muted">
              No listings yet. Your first shared meal is one click away.
            </p>
          )}
        </div>
      </StaggerItem>
    </StaggerGroup>
  );
}
