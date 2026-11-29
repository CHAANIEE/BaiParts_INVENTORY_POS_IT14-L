import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  ClipboardList,
  FileUp,
  History,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingCart,
  Truck,
  Users as UsersIcon,
} from 'lucide-react';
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
  { path: '/', label: 'Dashboard', roles: ALL, Page: Dashboard, Icon: LayoutDashboard },
  { path: '/parts', label: 'Parts', roles: ADMIN_MECHANIC, Page: Parts, Icon: Package },
  { path: '/suppliers', label: 'Suppliers', roles: ADMIN, Page: Suppliers, Icon: Truck },
  {
    path: '/stock-movements',
    label: 'Stock Movements',
    roles: ADMIN_STAFF,
    Page: StockMovements,
    Icon: ArrowLeftRight,
  },
  {
    path: '/point-of-sale',
    label: 'Point of Sale',
    roles: ADMIN_STAFF,
    Page: PointOfSales,
    Icon: ShoppingCart,
  },
  {
    path: '/sales-history',
    label: 'Sales History',
    roles: ADMIN_STAFF,
    Page: SalesHistory,
    Icon: Receipt,
  },
  {
    path: '/low-stock',
    label: 'Low-Stock Alerts',
    roles: ADMIN_MECHANIC,
    Page: LowStockAlerts,
    Icon: AlertTriangle,
  },
  {
    path: '/purchase-orders',
    label: 'Purchase Orders',
    roles: ADMIN,
    Page: PurchaseOrders,
    Icon: ClipboardList,
  },
  { path: '/reports', label: 'Reports', roles: ADMIN, Page: Reports, Icon: BarChart3 },
  { path: '/users', label: 'Users', roles: ADMIN, Page: Users, Icon: UsersIcon },
  { path: '/activity-log', label: 'Activity Log', roles: ADMIN, Page: ActivityLog, Icon: History },
  { path: '/import', label: 'Import Parts', roles: ADMIN, Page: Import, Icon: FileUp },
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