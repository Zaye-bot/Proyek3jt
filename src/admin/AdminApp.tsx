import { useEffect, useState } from 'react';
import { AdminShell } from './components/AdminShell';
import { Card } from './components/ui';
import { getAuthService, isLiveAuthEnabled } from './lib/auth';
import { supabase } from '../lib/supabase';
import { hasPermission } from './lib/permissions';
import {
  ADMIN_LOGIN_PATH,
  ADMIN_PAGE_PATHS,
  navigateAdmin,
  parseAdminPage,
  useNavigateAdmin,
  usePathname,
  type AdminPageKey,
} from './lib/router';
import type { AdminSession, PermissionSet } from './types/admin';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductsPage } from './pages/ProductsPage';
import { StockPage } from './pages/StockPage';
import { OrdersPage } from './pages/OrdersPage';
import { ReturnsPage } from './pages/ReturnsPage';
import { CustomersPage } from './pages/CustomersPage';
import { ShippingPage } from './pages/ShippingPage';
import { ContentPage } from './pages/ContentPage';
import { PromotionsPage } from './pages/PromotionsPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { SettingsPage } from './pages/SettingsPage';

const PAGE_PERMISSIONS: Record<AdminPageKey, keyof PermissionSet> = {
  dashboard: 'canViewDashboard',
  catalog: 'canManageProducts',
  products: 'canManageProducts',
  stock: 'canManageStock',
  orders: 'canManageOrders',
  returns: 'canManageOrders',
  customers: 'canManageCustomers',
  shipping: 'canManageShipping',
  content: 'canManageContent',
  promotions: 'canManagePromotions',
  admins: 'canManageAdmins',
  audit: 'canViewAuditLog',
  settings: 'canManageSettings',
};

export default function AdminApp() {
  const auth = getAuthService();
  const pathname = usePathname();
  const navigate = useNavigateAdmin();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    auth.getSession().then((found) => {
      if (!active) return;
      setSession(found);
      setAuthReady(true);
    });
    return () => {
      active = false;
    };
  }, [auth]);

  useEffect(() => {
    if (!isLiveAuthEnabled() || !supabase) return;
    const { data } = supabase.auth.onAuthStateChange(() => {
      auth.getSession().then((found) => setSession(found));
    });
    return () => data.subscription.unsubscribe();
  }, [auth]);

  useEffect(() => {
    if (!authReady) return;
    if (session && (pathname === ADMIN_LOGIN_PATH || pathname === '/admin')) {
      navigateAdmin(ADMIN_PAGE_PATHS.dashboard, true);
    } else if (!session && pathname !== ADMIN_LOGIN_PATH) {
      navigateAdmin(ADMIN_LOGIN_PATH, true);
    }
  }, [authReady, session, pathname]);

  if (!authReady) {
    return <p className="p-8 text-sm text-muted">Memeriksa sesi admin…</p>;
  }

  if (!session || pathname === ADMIN_LOGIN_PATH || pathname === '/admin') {
    return <LoginPage onSignedIn={setSession} />;
  }

  const page = parseAdminPage(pathname);
  const user = session.user;

  const handleSignOut = async () => {
    await auth.signOut();
    setSession(null);
    navigateAdmin(ADMIN_LOGIN_PATH, true);
  };

  const renderPage = () => {
    if (!page) {
      return (
        <Card className="py-12 text-center">
          <h1 className="font-editorial text-2xl">Halaman admin tidak ditemukan</h1>
          <p className="mt-2 text-sm text-muted">Rute tidak dikenali.</p>
          <div className="mt-4"><button type="button" className="text-xs underline" onClick={() => navigate(ADMIN_PAGE_PATHS.dashboard)}>Kembali ke Beranda</button></div>
        </Card>
      );
    }

    // Pemeriksaan peran di sisi UI hanyalah lapisan tambahan; setiap aksi
    // tetap divalidasi ulang di service/backend terhadap sesi terverifikasi.
    if (!hasPermission(user.role, PAGE_PERMISSIONS[page])) {
      return (
        <Card className="py-12 text-center">
          <h1 className="font-editorial text-2xl">Akses Ditolak</h1>
          <p className="mt-2 text-sm text-muted">Peran {user.role} tidak memiliki izin untuk halaman ini.</p>
        </Card>
      );
    }

    switch (page) {
      case 'dashboard': return <OverviewPage />;
      case 'products': return <ProductsPage actor={user} />;
      case 'stock': return <StockPage actor={user} />;
      case 'orders': return <OrdersPage actor={user} />;
      case 'returns': return <ReturnsPage actor={user} />;
      case 'customers': return <CustomersPage />;
      case 'shipping': return <ShippingPage actor={user} />;
      case 'catalog': return <CatalogPage isDemo={session.mode === 'DEMO'} actor={user} />;
      case 'content': return <ContentPage isDemo={session.mode === 'DEMO'} actor={user} />;
      case 'promotions': return <PromotionsPage />;
      case 'admins': return <AdminUsersPage actor={user} />;
      case 'audit': return <AuditLogPage />;
      case 'settings': return <SettingsPage actor={user} />;
    }
  };

  return (
    <AdminShell
      user={user}
      activePage={page}
      onNavigate={navigate}
      onSignOut={handleSignOut}
    >
      {renderPage()}
    </AdminShell>
  );
}
