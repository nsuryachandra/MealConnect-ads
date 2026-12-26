import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  ExternalLink,
  History,
  Hourglass,
  Inbox,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';
import { Logo } from './Logo';
import { EASE_CLAY, SPRING_SNAPPY, SPRING_TACTILE } from './Motion';
import { Avatar } from './ui';

const PROVIDER_NAV = [
  {
    group: 'Workspace',
    items: [
      { to: '/app/overview', label: 'Overview', icon: LayoutDashboard },
      { to: '/app/donate', label: 'Share food', icon: PlusCircle },
      { to: '/app/donations', label: 'My donations', icon: Package },
      { to: '/app/requests', label: 'Requests', icon: Inbox, count: 'incomingRequests' },
      { to: '/app/collections', label: 'Collections', icon: ClipboardCheck, count: 'upcomingCollections' },
      { to: '/app/expiry', label: 'Expiry watch', icon: Hourglass },
    ],
  },
  {
    group: 'Insights',
    items: [
      { to: '/app/impact', label: 'Impact', icon: LineChart },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const NGO_NAV = [
  {
    group: 'Workspace',
    items: [
      { to: '/app/overview', label: 'Overview', icon: LayoutDashboard },
      { to: '/app/discover', label: 'Find food', icon: Compass },
      { to: '/app/requests', label: 'My requests', icon: Inbox, count: 'pendingRequests' },
      { to: '/app/collections', label: 'Collections', icon: ClipboardCheck, count: 'upcomingCollections' },
      { to: '/app/history', label: 'History', icon: History },
    ],
  },
  {
    group: 'Insights',
    items: [
      { to: '/app/impact', label: 'Impact', icon: LineChart },
      { to: '/app/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const TITLES = [
  ['/app/overview', 'Overview'],
  ['/app/donate', 'Share food'],
  ['/app/donations', 'My donations'],
  ['/app/requests', 'Requests'],
  ['/app/collections', 'Collections'],
  ['/app/expiry', 'Expiry watch'],
  ['/app/impact', 'Impact'],
  ['/app/settings', 'Settings'],
  ['/app/discover', 'Find food'],
  ['/app/history', 'History'],
  ['/app/food/', 'Food details'],
];

const ACTIVITY_ICONS = {
  request_received: Inbox,
  request_submitted: Send,
  request_rejected: XCircle,
  request_cancelled: XCircle,
  request_expired: AlertTriangle,
  collection_created: ClipboardCheck,
  collection_completed: CheckCircle2,
  collection_cancelled: XCircle,
  collection_expired: AlertTriangle,
  donation_expired: AlertTriangle,
};

const ACTIVITY_TONES = {
  request_received: '',
  request_submitted: '',
  request_rejected: 'danger',
  request_cancelled: 'danger',
  request_expired: 'danger',
  collection_created: 'peach',
  collection_completed: '',
  collection_cancelled: 'danger',
  collection_expired: 'butter',
  donation_expired: 'butter',
};

function titleFor(pathname) {
  const match = TITLES.find(([prefix]) => pathname.startsWith(prefix));
  if (pathname.startsWith('/app/food/')) return 'Food details';
  return match ? match[1] : 'Workspace';
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hoveredNav, setHoveredNav] = useState(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [stats, setStats] = useState({});
  const [activity, setActivity] = useState(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const mounted = useRef(true);

  const isProvider = user.role === 'provider';
  const nav = isProvider ? PROVIDER_NAV : NGO_NAV;
  const title = titleFor(location.pathname);
  const badgeCount = isProvider ? stats.incomingRequests || 0 : stats.pendingRequests || 0;

  const loadStats = useCallback(async () => {
    try {
      const data = await api.get('/dashboard');
      if (mounted.current) setStats(data.stats || {});
    } catch {
      // Counts are a convenience; pages still work without them.
    }
  }, []);

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    try {
      const data = await api.get('/activity');
      if (mounted.current) setActivity(data.items || []);
    } catch {
      if (mounted.current) setActivity([]);
    } finally {
      if (mounted.current) setActivityLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
    setActivityOpen(false);
    setProfileOpen(false);
    loadStats();
  }, [location.pathname, loadStats]);

  useEffect(() => {
    const listener = () => loadStats();
    window.addEventListener('mc:refresh', listener);
    return () => window.removeEventListener('mc:refresh', listener);
  }, [loadStats]);

  useEffect(() => {
    document.title = `${title} · MealConnect`;
  }, [title]);

  useEffect(() => {
    if (!activityOpen) return;
    loadActivity();
  }, [activityOpen, loadActivity]);

  useEffect(() => {
    if (!activityOpen && !profileOpen) return;
    const onDown = (event) => {
      if (event.target.closest('[data-popover]') || event.target.closest('[data-popover-trigger]')) return;
      setActivityOpen(false);
      setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [activityOpen, profileOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const toggleMenu = () => {
    if (window.innerWidth <= 1024) {
      setSidebarOpen((open) => !open);
    } else {
      setSidebarCollapsed((collapsed) => !collapsed);
    }
  };

  const linksForMobile = nav[0].items.slice(0, 4);

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            className="mobile-overlay"
            onClick={() => setSidebarOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
        )}
      </AnimatePresence>

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Link to="/app/overview" aria-label="MealConnect home" className="row" style={{ gap: 9, textDecoration: 'none' }}>
            <Logo size={32} />
            <span
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: '.99rem',
                letterSpacing: '-0.03em',
                color: 'var(--ink)',
              }}
            >
              Meal<span style={{ color: 'var(--botanical)' }}>Connect</span>
            </span>
          </Link>
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <div className="org-card">
          <Avatar name={user.orgName} peach={!isProvider} />
          <div style={{ minWidth: 0 }}>
            <div className="org-name">{user.orgName}</div>
            <div className="org-role">
              <span className="role-dot" />
              {isProvider ? 'Food provider' : 'Community NGO'}
            </div>
          </div>
        </div>

        <nav className="nav-scroll" aria-label="Main navigation" onMouseLeave={() => setHoveredNav(null)}>
          <LayoutGroup id="sidebar-nav">
            {nav.map((section) => (
              <div className="nav-group" key={section.group}>
                <div className="nav-group-label">{section.group}</div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const count = item.count ? stats[item.count] || 0 : 0;
                  const isHovered = hoveredNav === item.to;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className="nav-link"
                      onMouseEnter={() => setHoveredNav(item.to)}
                    >
                      {({ isActive }) => (
                        <>
                          {isHovered && !isActive && (
                            <motion.span
                              layoutId="sidebar-hover-pill"
                              className="nav-hover-bg"
                              transition={SPRING_SNAPPY}
                            />
                          )}
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-active-pill"
                              className="nav-active-bg"
                              transition={SPRING_TACTILE}
                            />
                          )}
                          <motion.span
                            className={`nav-icon-box ${isActive ? 'active' : ''}`}
                            animate={isActive ? { scale: [1, 1.12, 1], rotate: [-4, 0] } : { scale: 1, rotate: 0 }}
                            transition={{ duration: 0.28, ease: EASE_CLAY }}
                          >
                            <Icon size={15} />
                          </motion.span>
                          <span className="nav-label">{item.label}</span>
                          {count > 0 ? (
                            <span className="nav-count">{count > 99 ? '99+' : count}</span>
                          ) : (
                            isActive && <span className="nav-active-dot" aria-hidden="true" />
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </LayoutGroup>
        </nav>

        <div className="sidebar-footer">
          <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} transition={SPRING_SNAPPY}>
            <Link
              to={isProvider ? '/app/donate' : '/app/discover'}
              className="btn btn-primary sidebar-cta"
            >
              {isProvider ? <PlusCircle size={16} /> : <Compass size={16} />}
              {isProvider ? 'Share surplus food' : 'Find food nearby'}
            </Link>
          </motion.div>
          <p className="sidebar-note">
            Every portion shared is a meal that stays out of the bin.
          </p>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={toggleMenu} aria-label="Toggle navigation menu">
            <Menu size={18} />
          </button>
          <div>
            <span className="topbar-crumb">{isProvider ? 'Provider workspace' : 'NGO workspace'}</span>
            <AnimatePresence mode="wait">
              <motion.span
                key={title}
                className="topbar-title"
                style={{ display: 'inline-block' }}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.16, ease: EASE_CLAY }}
              >
                {title}
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="topbar-spacer" />
          <div className="topbar-actions" style={{ position: 'relative' }}>
            <button
              className="icon-btn"
              onClick={() => {
                setActivityOpen((open) => !open);
                setProfileOpen(false);
              }}
              aria-label="Recent activity"
              data-popover-trigger
            >
              <Bell size={18} />
              {badgeCount > 0 && <span className="dot" />}
            </button>
            <button
              className="profile-btn"
              onClick={() => {
                setProfileOpen((open) => !open);
                setActivityOpen(false);
              }}
              data-popover-trigger
              aria-label="Account menu"
            >
              <Avatar name={user.orgName} peach={!isProvider} />
              <span className="profile-name">{user.orgName}</span>
            </button>

            <AnimatePresence>
              {activityOpen && (
                <motion.div
                  className="popover"
                  data-popover
                  initial={{ opacity: 0, y: -8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={SPRING_SNAPPY}
                >
                  <div className="popover-head">
                    <h3>Recent activity</h3>
                    <button className="activity-refresh" onClick={loadActivity} disabled={activityLoading}>
                      <RefreshCw size={12} style={activityLoading ? { animation: 'spin .8s linear infinite' } : undefined} />
                      Refresh
                    </button>
                  </div>
                  <div className="popover-scroll">
                    {activityLoading && !activity && (
                      <div className="activity-empty">Loading activity…</div>
                    )}
                    {activity && activity.length === 0 && (
                      <div className="activity-empty">
                        Nothing yet. Activity appears here as requests, acceptances and handovers happen.
                      </div>
                    )}
                    {activity &&
                      activity.map((item, index) => {
                        const Icon = ACTIVITY_ICONS[item.type] || Sparkles;
                        const tone = ACTIVITY_TONES[item.type] || '';
                        return (
                          <motion.div
                            className="activity-item"
                            key={`${item.type}-${item.entityId}-${index}`}
                            initial={{ opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.25), ease: EASE_CLAY }}
                          >
                            <span className={`activity-icon ${tone}`}>
                              <Icon size={14} />
                            </span>
                            <div>
                              <div>{item.message}</div>
                              <div className="activity-time">
                                {item.reference ? (
                                  <>
                                    <span className="mono-code">{item.reference}</span> ·{' '}
                                  </>
                                ) : (
                                  ''
                                )}
                                {timeAgo(item.at)}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  className="popover profile-popover"
                  data-popover
                  initial={{ opacity: 0, y: -8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={SPRING_SNAPPY}
                >
                  <div className="profile-menu-header">
                    <div className="pm-name">{user.orgName}</div>
                    <div className="pm-email">{user.email}</div>
                  </div>
                  <Link to="/app/settings" className="profile-menu-item" onClick={() => setProfileOpen(false)}>
                    <Settings size={15} />
                    Account settings
                  </Link>
                  <Link to={isProvider ? '/app/donate' : '/app/discover'} className="profile-menu-item">
                    <Sparkles size={15} />
                    {isProvider ? 'Share surplus food' : 'Find food nearby'}
                  </Link>
                  <a href="/" className="profile-menu-item">
                    <ExternalLink size={15} />
                    View public site
                  </a>
                  <button className="profile-menu-item danger" onClick={handleLogout}>
                    <LogOut size={15} />
                    Sign out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <main className="page-content">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_TACTILE}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <nav className="mobile-tabbar" aria-label="Quick navigation">
        <LayoutGroup id="mobile-tabbar">
          {linksForMobile.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} className="mobile-tab">
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="mobile-tab-active"
                        className="mobile-tab-pill"
                        transition={SPRING_SNAPPY}
                        aria-hidden="true"
                      />
                    )}
                    <Icon size={19} />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </LayoutGroup>
      </nav>
    </div>
  );
}
