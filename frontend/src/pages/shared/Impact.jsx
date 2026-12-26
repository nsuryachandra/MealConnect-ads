import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardCheck,
  HandHeart,
  Leaf,
  Package,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { fmtNumber, fmtShortDate, plural } from '../../lib/format';
import { ImpactArt } from '../../components/Art';
import { CategoryRing, WeeklyBars } from '../../components/charts';
import { CountUp, FloatingArt, SpotlightTiltCard, StaggerGroup, StaggerItem } from '../../components/Motion';
import { ErrorState, PageHead, SkeletonOverview, StatCell } from '../../components/ui';

export default function Impact() {
  const { user } = useAuth();
  const isProvider = user.role === 'provider';
  const [analytics, setAnalytics] = useState(null);
  const [history, setHistory] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    setAnalytics(null);
    setHistory(null);
    return Promise.all([api.get('/analytics'), api.get('/history')])
      .then(([analyticsData, historyData]) => {
        setAnalytics(analyticsData);
        setHistory(historyData);
      })
      .catch((err) => {
        setError(err.message);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <ErrorState
        title="Could not load impact data"
        message={error}
        onRetry={load}
      />
    );
  }
  if (!analytics || !history) return <SkeletonOverview />;

  const totals = analytics.totals || {};
  const weekly = analytics.weekly || [];
  const categories = analytics.categories || [];
  const recent = (history.history || []).slice(0, 5);
  const heroValue = isProvider ? totals.completed : totals.received;
  const rescueRate =
    isProvider && totals.published > 0
      ? Math.round((totals.completed / totals.published) * 100)
      : null;

  return (
    <StaggerGroup>
      <PageHead
        title="Impact"
        sub={
          isProvider
            ? 'A quiet record of what did not become waste. Every completed handover is a meal in someone’s hands.'
            : 'The meals your organisation brought to the table, counted with care.'
        }
        actions={
          <Link to={isProvider ? '/app/donations' : '/app/history'} className="btn btn-secondary">
            {isProvider ? 'Donation records' : 'Full history'} <ArrowRight size={15} />
          </Link>
        }
      />

      <StaggerItem className="impact-hero">
        <SpotlightTiltCard
          className="impact-big clay-forest"
          glowColor="rgba(5, 150, 105, 0.22)"
          maxTilt={2.8}
        >
          <div>
            <span className="impact-kicker">
              <Leaf size={14} /> {isProvider ? 'Portions rescued' : 'Meals received'}
            </span>
            <div className="impact-value mono-num" style={{ marginTop: 12 }}>
              <CountUp value={heroValue || 0} formatter={fmtNumber} />
            </div>
            <p className="impact-caption" style={{ marginTop: 8 }}>
              {isProvider
                ? 'Completed handovers, portion by portion. This is food that reached people instead of a bin.'
                : 'Portions collected from providers and turned into meals for your community.'}
            </p>
          </div>
          <div className="impact-art">
            <FloatingArt amplitude={7} duration={5}>
              <ImpactArt />
            </FloatingArt>
          </div>
        </SpotlightTiltCard>

        <div className="impact-side">
          <div className="impact-mini card">
            <span className="im-label">
              <ClipboardCheck size={14} /> Handovers completed
            </span>
            <span className="im-value mono-num">
              <CountUp value={totals.collectionsCompleted || 0} formatter={fmtNumber} />
            </span>
            <span className="tiny muted">each one recorded for both sides</span>
          </div>
          <div className="impact-mini card">
            <span className="im-label">
              {isProvider ? <TrendingUp size={14} /> : <Package size={14} />}
              {isProvider ? 'Rescue rate' : 'Requests placed'}
            </span>
            <span className="im-value mono-num">
              {isProvider
                ? rescueRate === null
                  ? '—'
                  : `${rescueRate}%`
                : fmtNumber(totals.requestsCount)}
            </span>
            <span className="tiny muted">
              {isProvider ? 'of published portions reached people' : 'across your food-rescue journey'}
            </span>
          </div>
        </div>
      </StaggerItem>

      <StaggerItem className="stat-strip" style={{ marginBottom: 18 }}>
        {isProvider ? (
          <>
            <StatCell
              label="Published"
              value={fmtNumber(totals.published)}
              note="portions offered"
              icon={<UtensilsCrossed size={13} />}
            />
            <StatCell
              label="Collected"
              value={fmtNumber(totals.completed)}
              note="portions completed"
              icon={<ClipboardCheck size={13} />}
            />
            <StatCell
              label="Available"
              value={fmtNumber(totals.available)}
              note="portions still open"
              icon={<Package size={13} />}
            />
            <StatCell
              label="Expired"
              value={fmtNumber(totals.expired)}
              note="uncollected portions"
              icon={<Leaf size={13} />}
            />
          </>
        ) : (
          <>
            <StatCell
              label="Requested"
              value={fmtNumber(totals.requested)}
              note="portions asked for"
              icon={<HandHeart size={13} />}
            />
            <StatCell
              label="Accepted"
              value={fmtNumber(totals.accepted)}
              note="approved by providers"
              icon={<ClipboardCheck size={13} />}
            />
            <StatCell
              label="Received"
              value={fmtNumber(totals.received)}
              note="collected portions"
              icon={<Package size={13} />}
            />
            <StatCell
              label="Unfulfilled"
              value={fmtNumber(totals.unfulfilled)}
              note="requests not fully met"
              icon={<Leaf size={13} />}
            />
          </>
        )}
      </StaggerItem>

      <StaggerItem className="impact-grid">
        <div className="chart-card card">
          <div className="chart-head">
            <div>
              <h3>Portions over time</h3>
              <p>{isProvider ? 'Completed portions per week' : 'Received portions per week'}</p>
            </div>
            <span className="badge badge-completed">Last 8 weeks</span>
          </div>
          <WeeklyBars data={weekly} />
        </div>

        <div className="chart-card card">
          <div className="chart-head">
            <div>
              <h3>{isProvider ? 'What you shared' : 'What you received'}</h3>
              <p>Portions by food category</p>
            </div>
          </div>
          <CategoryRing
            data={categories}
            centerValue={fmtNumber(
              categories.reduce((sum, row) => sum + (row.portions || 0), 0)
            )}
            centerLabel="portions"
          />
        </div>
      </StaggerItem>

      <StaggerItem className="impact-history card">
        <div className="panel-head">
          <span className="panel-title">Recent handovers</span>
          <Link to={isProvider ? '/app/donations' : '/app/history'} className="panel-link">
            See every record <ArrowRight size={13} />
          </Link>
        </div>
        {recent.length ? (
          <div>
            {recent.map((row) => (
              <div className="history-mini-row" key={row.collectionId}>
                <span className="icon-bubble lime" style={{ width: 34, height: 34, borderRadius: 11 }}>
                  <ClipboardCheck size={15} />
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{row.foodName}</div>
                  <div className="tiny muted">
                    <span className="mono-code">{row.reference}</span> ·{' '}
                    {isProvider ? row.ngoName : row.providerName} · {plural(row.quantity, 'portion')}
                  </div>
                </div>
                <span className="hm-date mono-code">{fmtShortDate(row.completedAt)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="activity-empty">
            No completed handovers yet. Your first shared meal will appear here.
          </div>
        )}
      </StaggerItem>
    </StaggerGroup>
  );
}
