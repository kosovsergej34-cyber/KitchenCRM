import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore } from './hooks/useAuth';
import { authApi } from './api/auth';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Clients from './pages/Clients';
import ClientDetail from './pages/ClientDetail';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Measurements from './pages/Measurements';
import Designs from './pages/Designs';
import Calculator from './pages/Calculator';
import Documents from './pages/Documents';
import Production from './pages/Production';
import Finance from './pages/Finance';
import Delivery from './pages/Delivery';
import Warranty from './pages/Warranty';
import Analytics from './pages/Analytics';
import Portal from './pages/Portal';
import Automations from './pages/Automations';
import Changes from './pages/Changes';
import Taxes from './pages/Taxes';
import Bazis from './pages/Bazis';
import Messages from './pages/Messages';
import CalendarPage from './pages/CalendarPage';
import Consents from './pages/Consents';
import Purchases from './pages/Purchases';

export default function App() {
  const { isAuthenticated, setAuth, logout } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated && !useAuthStore.getState().user) {
      authApi.getProfile().then((user) => setAuth(user)).catch(() => logout());
    }
  }, []);

  if (window.location.pathname.startsWith('/portal') && !isAuthenticated) {
    return (
      <Routes>
        <Route path="/portal" element={<Portal />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/clients" element={<Clients />} />
        <Route path="/clients/:id" element={<ClientDetail />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="/measurements" element={<Measurements />} />
        <Route path="/designs" element={<Designs />} />
        <Route path="/calculator" element={<Calculator />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/production" element={<Production />} />
        <Route path="/finance" element={<Finance />} />
        <Route path="/delivery" element={<Delivery />} />
        <Route path="/warranty" element={<Warranty />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/automations" element={<Automations />} />
        <Route path="/changes" element={<Changes />} />
        <Route path="/taxes" element={<Taxes />} />
        <Route path="/bazis" element={<Bazis />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/consents" element={<Consents />} />
        <Route path="/purchases" element={<Purchases />} />
        <Route path="/portal" element={<Portal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
