import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { useAuth } from './context/AuthContext';
import AppShell from './components/AppShell';
import AuthLayout from './layouts/AuthLayout';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Impact from './pages/shared/Impact';
import Settings from './pages/shared/Settings';
import ProviderOverview from './pages/provider/Overview';
import Donate from './pages/provider/Donate';
import Donations from './pages/provider/Donations';
import ProviderRequests from './pages/provider/Requests';
import ProviderCollections from './pages/provider/Collections';
import Expiry from './pages/provider/Expiry';
import NgoOverview from './pages/ngo/Overview';
import Discover from './pages/ngo/Discover';
import FoodDetails from './pages/ngo/FoodDetails';
import NgoRequests from './pages/ngo/Requests';
import NgoCollections from './pages/ngo/Collections';
import History from './pages/ngo/History';

function Splash() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: 'var(--surface, #F9FAF6)',
      }}
    >
      <div className="loading-block">
        <span className="spinner" />
        Setting the table…
      </div>
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (user) return <Navigate to="/app/overview" replace />;
  return children;
}

function RoleOverview() {
  const { user } = useAuth();
  return user.role === 'provider' ? <ProviderOverview /> : <NgoOverview />;
}

function RoleRequests() {
  const { user } = useAuth();
  return user.role === 'provider' ? <ProviderRequests /> : <NgoRequests />;
}

function RoleCollections() {
  const { user } = useAuth();
  return user.role === 'provider' ? <ProviderCollections /> : <NgoCollections />;
}

function OnlyRole({ role, children }) {
  const { user } = useAuth();
  if (user.role !== role) return <Navigate to="/app/overview" replace />;
  return children;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Routes>
      <Route path="/" element={<Landing />} />

      <Route
        element={
          <GuestOnly>
            <AuthLayout />
          </GuestOnly>
        }
      >
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/app/overview" replace />} />
        <Route path="overview" element={<RoleOverview />} />
        <Route
          path="donate"
          element={
            <OnlyRole role="provider">
              <Donate />
            </OnlyRole>
          }
        />
        <Route
          path="donations"
          element={
            <OnlyRole role="provider">
              <Donations />
            </OnlyRole>
          }
        />
        <Route path="requests" element={<RoleRequests />} />
        <Route path="collections" element={<RoleCollections />} />
        <Route
          path="expiry"
          element={
            <OnlyRole role="provider">
              <Expiry />
            </OnlyRole>
          }
        />
        <Route
          path="discover"
          element={
            <OnlyRole role="ngo">
              <Discover />
            </OnlyRole>
          }
        />
        <Route
          path="history"
          element={
            <OnlyRole role="ngo">
              <History />
            </OnlyRole>
          }
        />
        <Route path="impact" element={<Impact />} />
        <Route path="settings" element={<Settings />} />
        <Route path="food/:id" element={<FoodDetails />} />
        <Route path="*" element={<Navigate to="/app/overview" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </MotionConfig>
  );
}
