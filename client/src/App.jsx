import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Parts from './pages/Parts';
import Suppliers from './pages/Suppliers';
import StockMovements from './pages/StockMovements';
import PointOfSales from './pages/PointOfSales';
import SalesHistory from './pages/SalesHistory';
import LowStockAlerts from './pages/LowStockAlerts';
import PurchaseOrders from './pages/PurchaseOrders';
import Reports from './pages/Reports';
import Users from './pages/Users';
import ActivityLog from './pages/ActivityLog';
import Import from './pages/Import';

const ALL = ['Administrator', 'Sales Staff', 'Mechanic'];
const ADMIN = ['Administrator'];
const ADMIN_STAFF = ['Administrator', 'Sales Staff'];
const ADMIN_MECHANIC = ['Administrator', 'Mechanic'];

// One list drives both the routes and the side menu, so they always match
const PAGES = [
  { path: '/', label: 'Dashboard', roles: ALL, Page: Dashboard },
  { path: '/parts', label: 'Parts', roles: ADMIN_MECHANIC, Page: Parts },
  { path: '/suppliers', label: 'Suppliers', roles: ADMIN, Page: Suppliers },
  { path: '/stock-movements', label: 'Stock Movements', roles: ADMIN_STAFF, Page: StockMovements },
  { path: '/point-of-sale', label: 'Point of Sale', roles: ADMIN_STAFF, Page: PointOfSales },
  { path: '/sales-history', label: 'Sales History', roles: ADMIN_STAFF, Page: SalesHistory },
  { path: '/low-stock', label: 'Low-Stock Alerts', roles: ADMIN_MECHANIC, Page: LowStockAlerts },
  { path: '/purchase-orders', label: 'Purchase Orders', roles: ADMIN, Page: PurchaseOrders },
  { path: '/reports', label: 'Reports', roles: ADMIN, Page: Reports },
  { path: '/users', label: 'Users', roles: ADMIN, Page: Users },
  { path: '/activity-log', label: 'Activity Log', roles: ADMIN, Page: ActivityLog },
  { path: '/import', label: 'Import Parts', roles: ADMIN, Page: Import },
];

function Layout() {
  return (
    <div className="app-shell">
      <Sidebar items={PAGES} />
      <div className="main-area">
        <Navbar />
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          {PAGES.map(({ path, roles, Page }) => (
            <Route
              key={path}
              path={path}
              element={
                <ProtectedRoute roles={roles}>
                  <Page />
                </ProtectedRoute>
              }
            />
          ))}
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}