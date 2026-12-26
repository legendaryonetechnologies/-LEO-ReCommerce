import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { RmasPage } from './pages/RmasPage';
import { RmaDetailPage } from './pages/RmaDetailPage';
import { InboundPage } from './pages/InboundPage';
import { InboundDetailPage } from './pages/InboundDetailPage';
import { InspectionsPage } from './pages/InspectionsPage';
import { InspectionDetailPage } from './pages/InspectionDetailPage';
import { RestockPage } from './pages/RestockPage';
import { RestockDetailPage } from './pages/RestockDetailPage';
import { RefundsPage } from './pages/RefundsPage';
import { RefundDetailPage } from './pages/RefundDetailPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/rmas" element={<RmasPage />} />
          <Route path="/rmas/:id" element={<RmaDetailPage />} />
          <Route path="/inbound" element={<InboundPage />} />
          <Route path="/inbound/:id" element={<InboundDetailPage />} />
          <Route path="/inspections" element={<InspectionsPage />} />
          <Route path="/inspections/:id" element={<InspectionDetailPage />} />
          <Route path="/restock" element={<RestockPage />} />
          <Route path="/restock/:id" element={<RestockDetailPage />} />
          <Route path="/refunds" element={<RefundsPage />} />
          <Route path="/refunds/:id" element={<RefundDetailPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
