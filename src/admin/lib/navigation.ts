import type { AdminPageKey } from './router';
import { hasPermission } from './permissions';
import type { AdminRole, PermissionSet } from '../types/admin';

export type AdminNavSection = 'main' | 'advanced';

export interface AdminNavItem {
  key: AdminPageKey;
  label: string;
  permission: keyof PermissionSet;
  section: AdminNavSection;
  disabledModule?: boolean;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { key: 'dashboard', label: 'Beranda', permission: 'canViewDashboard', section: 'main' },
  { key: 'catalog', label: 'Produk & Foto', permission: 'canManageProducts', section: 'main' },
  { key: 'content', label: 'Teks Website', permission: 'canManageContent', section: 'main' },
  { key: 'stock', label: 'Stok Produk', permission: 'canManageStock', section: 'main' },
  { key: 'orders', label: 'Pesanan', permission: 'canManageOrders', section: 'main' },
  { key: 'returns', label: 'Batal & Retur', permission: 'canManageOrders', section: 'main' },
  { key: 'customers', label: 'Pelanggan', permission: 'canManageCustomers', section: 'main' },
  { key: 'shipping', label: 'Pengiriman', permission: 'canManageShipping', section: 'main' },
  { key: 'products', label: 'Data Produk', permission: 'canManageProducts', section: 'advanced' },
  { key: 'promotions', label: 'Promosi', permission: 'canManagePromotions', section: 'advanced', disabledModule: true },
  { key: 'admins', label: 'Akun Admin', permission: 'canManageAdmins', section: 'advanced' },
  { key: 'audit', label: 'Riwayat Perubahan', permission: 'canViewAuditLog', section: 'advanced' },
  { key: 'settings', label: 'Pengaturan Toko', permission: 'canManageSettings', section: 'advanced' },
];

export function getAdminNavigation(role: AdminRole): AdminNavItem[] {
  return ADMIN_NAV_ITEMS.filter((item) => hasPermission(role, item.permission));
}
