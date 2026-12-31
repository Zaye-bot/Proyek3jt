import { useEffect, useState, type ReactNode } from 'react';
import {
  Boxes,
  ChevronDown,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  RotateCcw,
  ScrollText,
  Settings,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { ADMIN_PAGE_PATHS, type AdminPageKey } from '../lib/router';
import { ADMIN_NAV_ITEMS, getAdminNavigation, type AdminNavItem } from '../lib/navigation';
import { BRAND_ASSETS } from '../../data/catalog';
import type { AdminUser } from '../types/admin';

const NAV_ICONS: Record<AdminPageKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  catalog: ImageIcon,
  products: Package,
  stock: Boxes,
  orders: ShoppingBag,
  returns: RotateCcw,
  customers: Users,
  shipping: Truck,
  content: FileText,
  promotions: Tag,
  admins: ShieldCheck,
  audit: ScrollText,
  settings: Settings,
};

export function AdminShell({
  user,
  activePage,
  onNavigate,
  onSignOut,
  children,
}: {
  user: AdminUser;
  activePage: AdminPageKey | null;
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const visibleItems = getAdminNavigation(user.role);
  const mainItems = visibleItems.filter((item) => item.section === 'main');
  const advancedItems = visibleItems.filter((item) => item.section === 'advanced');
  const activeIsAdvanced = advancedItems.some((item) => item.key === activePage);
  const [advancedOpen, setAdvancedOpen] = useState(activeIsAdvanced);
  const activeLabel = ADMIN_NAV_ITEMS.find((item) => item.key === activePage)?.label ?? 'Halaman Admin';

  useEffect(() => {
    if (activeIsAdvanced) setAdvancedOpen(true);
  }, [activeIsAdvanced]);

  const renderItem = (item: AdminNavItem) => {
    const Icon = NAV_ICONS[item.key];
    const active = activePage === item.key;
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => onNavigate(ADMIN_PAGE_PATHS[item.key])}
        aria-current={active ? 'page' : undefined}
        className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors md:w-full ${
          item.section === 'advanced' ? 'md:pl-8' : ''
        } ${active ? 'bg-ink text-on-ink' : 'text-ink hover:bg-surface'}`}
      >
        <Icon size={15} className="shrink-0" />
        <span>{item.label}</span>
        {item.disabledModule && <Lock size={11} className="ml-auto opacity-70" />}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-xl focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-on-ink"
      >
        Lewati ke konten utama
      </a>

      <div className="flex min-h-screen flex-col md:flex-row">
        <aside className="w-full shrink-0 border-b border-line bg-surface md:w-64 md:border-b-0 md:border-r">
          <div className="flex items-center justify-between gap-2 px-5 py-5 md:block">
            <div>
              <div className="flex items-center gap-2">
                <img
                  src={BRAND_ASSETS.logo}
                  alt=""
                  aria-hidden="true"
                  className="brand-mark brand-mark-on-light h-8 w-8 object-contain"
                />
                <p className="brand-wordmark text-2xl text-ink">Locapola</p>
              </div>
              <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-muted">Pengelolaan Toko</p>
            </div>
            <a
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-card/70 px-2.5 py-1.5 text-[11px] text-ink hover:bg-card md:mt-4"
            >
              <ExternalLink size={12} /> Lihat Website
            </a>
          </div>

          <nav aria-label="Navigasi admin" className="px-3 pb-3 md:pb-6">
            <p className="hidden px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted md:block">
              Menu utama
            </p>
            <div className="flex flex-wrap gap-1 md:flex-col">{mainItems.map(renderItem)}</div>

            {advancedItems.length > 0 && (
              <div className="mt-2 border-t border-line pt-2">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((open) => !open)}
                  aria-expanded={advancedOpen}
                  aria-controls="admin-advanced-nav"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-ink hover:bg-background"
                >
                  <Settings2 size={15} className="shrink-0" />
                  <span>Pengaturan Lanjutan</span>
                  <ChevronDown size={14} className={`ml-auto transition-transform ${advancedOpen ? 'rotate-180' : ''}`} />
                </button>
                <div
                  id="admin-advanced-nav"
                  className={`mt-1 flex flex-wrap gap-1 md:flex-col ${advancedOpen ? '' : 'hidden'}`}
                >
                  {advancedItems.map(renderItem)}
                </div>
              </div>
            )}
          </nav>

          <div className="hidden border-t border-line px-5 py-4 md:block">
            <p className="text-xs font-semibold text-ink">{user.name}</p>
            <p className="truncate text-[11px] text-muted">{user.email}</p>
            <p className="mt-1 text-[11px] font-medium text-plum">Masuk sebagai {user.role}</p>
            <button
              type="button"
              onClick={onSignOut}
              className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink"
            >
              <LogOut size={13} /> Keluar
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-card/70 px-5 py-3 md:px-8">
            <p className="text-xs text-muted">
              Admin Locapola · <span className="font-medium text-ink">{activeLabel}</span>
            </p>
            <div className="flex items-center gap-3 text-xs">
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-medium text-ink">
                {user.role}
              </span>
              <button type="button" onClick={onSignOut} className="inline-flex items-center gap-1 text-muted hover:text-ink md:hidden">
                <LogOut size={13} /> Keluar
              </button>
            </div>
          </header>

          <main id="admin-main" className="mx-auto w-full max-w-7xl flex-1 px-5 py-6 md:px-8">
            <div key={activePage} className="motion-page-enter">
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
