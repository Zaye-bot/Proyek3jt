import { createDemoDataStore, type DemoDataStore } from '../data/demoData';
import type {
  AdminSettings,
  AdminUser,
  AdjustStockInput,
  AuditLogRecord,
  ContentBlock,
  CustomerRecord,
  OrderRecord,
  OrderStatus,
  OverviewData,
  PermissionSet,
  ProductRecord,
  ReturnCase,
  ShippingMethod,
  StockMovement,
  StockMovementReason,
} from '../types/admin';
import { hasPermission } from './permissions';
import {
  canReleaseStockOnCancel,
  canTransitionOrder,
  ORDER_STATUS_LABELS,
} from './orderRules';
import { getFitDataStatus, type FitProduct } from '../../fit/recommendation';
import { PRODUCTS } from '../../data/catalog';
import { fitCategoryForProductCategory, saveFitProduct as storeFitProduct } from '../../fit/productFitData';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { SupabaseAdminDataService } from './supabaseService';
import { DomainError, PermissionError } from './errors';

export { DomainError, PermissionError } from './errors';

export interface AdminDataService {
  readonly mode: 'DEMO' | 'SUPABASE';
  getOverview(): Promise<OverviewData>;
  listProducts(): Promise<ProductRecord[]>;
  saveFitProduct(product: FitProduct, actor: AdminUser): Promise<void>;
  setProductStatus(productId: string, status: ProductRecord['status'], actor: AdminUser): Promise<ProductRecord>;
  listStockMovements(): Promise<StockMovement[]>;
  adjustStock(input: AdjustStockInput, actor: AdminUser): Promise<StockMovement>;
  listOrders(): Promise<OrderRecord[]>;
  transitionOrderStatus(orderId: string, nextStatus: OrderStatus, actor: AdminUser): Promise<OrderRecord>;
  updateShippingStatus(orderId: string, shippingStatus: OrderRecord['shippingStatus'], manualTracking: string, actor: AdminUser): Promise<OrderRecord>;
  listReturns(): Promise<ReturnCase[]>;
  inspectReturn(caseId: string, decision: 'Approved' | 'Rejected', note: string, actor: AdminUser): Promise<ReturnCase>;
  restockReturn(caseId: string, actor: AdminUser): Promise<ReturnCase>;
  markRefundProcessed(caseId: string, reference: string, actor: AdminUser): Promise<ReturnCase>;
  listCustomers(): Promise<CustomerRecord[]>;
  listContent(): Promise<ContentBlock[]>;
  updateContent(id: string, title: string, body: string, actor: AdminUser, isPublished?: boolean): Promise<ContentBlock>;
  listShippingMethods(): Promise<ShippingMethod[]>;
  listAdmins(): Promise<AdminUser[]>;
  setAdminStatus(adminId: string, status: AdminUser['status'], actor: AdminUser): Promise<AdminUser>;
  listAuditLog(): Promise<AuditLogRecord[]>;
  getSettings(): Promise<AdminSettings>;
  updateSettings(patch: Partial<AdminSettings>, actor: AdminUser): Promise<AdminSettings>;
}

const VALID_REASONS = new Set<StockMovementReason>([
  'Initial stock',
  'Manual adjustment',
  'Order reserved',
  'Order cancelled',
  'Return received',
  'Damaged',
  'Restock',
  'Correction',
]);

const MAX_STOCK_DELTA = 1000;

export class DemoAdminDataService implements AdminDataService {
  readonly mode = 'DEMO' as const;
  private store: DemoDataStore = createDemoDataStore();
  private stockIdempotency = new Map<string, string>();

  private assert(actor: AdminUser, permission: keyof PermissionSet): void {
    if (!hasPermission(actor.role, permission)) {
      throw new PermissionError();
    }
  }

  private nextId(prefix: string): string {
    this.store.sequence += 1;
    return `demo-${prefix}-${this.store.sequence}`;
  }

  private audit(
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
    actor: AdminUser,
    metadata?: AuditLogRecord['metadata']
  ): void {
    const entry: AuditLogRecord = {
      id: this.nextId('audit'),
      action,
      entityType,
      entityId,
      summary,
      actorName: actor.name,
      actorRole: actor.role,
      createdAt: new Date().toISOString(),
      metadata: { ...metadata, mode: 'DEMO' },
    };
    this.store.auditLog = [entry, ...this.store.auditLog];
  }

  /**
   * Satu fungsi sinkron tanpa await di antara baca-stok dan tulis-stok:
   * dalam satu event loop JS tidak ada interleave, sehingga perubahan stok +
   * pencatatan movement bersifat atomik di adapter DEMO. Adapter SUPABASE
   * wajib memakai RPC/transaksi DB dengan penguncian baris (FOR UPDATE) agar
   * aman terhadap race antar proses/serverless.
   */
  private applyStockChange(
    variantId: string,
    delta: number,
    reason: StockMovementReason,
    note: string | undefined,
    actor: AdminUser,
    reference?: { type: StockMovement['referenceType']; id: string }
  ): StockMovement {
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > MAX_STOCK_DELTA) {
      throw new DomainError('Perubahan stok harus bilangan bulat bukan nol (maks. 1000).');
    }
    if (!VALID_REASONS.has(reason)) {
      throw new DomainError('Alasan perubahan stok tidak valid.');
    }
    let targetProduct: ProductRecord | undefined;
    let targetVariant = undefined;
    for (const product of this.store.products) {
      const found = product.variants.find((v) => v.id === variantId);
      if (found) {
        targetProduct = product;
        targetVariant = found;
        break;
      }
    }
    if (!targetProduct || !targetVariant) {
      throw new DomainError('Varian tidak ditemukan.');
    }
    const beforeStock = targetVariant.stock;
    const afterStock = beforeStock + delta;
    if (afterStock < 0) {
      throw new DomainError('Stok tidak boleh menjadi negatif.');
    }
    // Mutasi terkontrol di dalam adapter DEMO, keduanya terjadi bersamaan.
    targetVariant.stock = afterStock;
    const movement: StockMovement = {
      id: this.nextId('mov'),
      variantId,
      productName: targetProduct.name,
      variantLabel: `${targetVariant.color} / ${targetVariant.size}`,
      delta,
      beforeStock,
      afterStock,
      reason,
      note: note?.trim() || undefined,
      actorName: actor.name,
      actorRole: actor.role,
      createdAt: new Date().toISOString(),
      referenceType: reference?.type ?? 'manual',
      referenceId: reference?.id,
    };
    this.store.movements = [movement, ...this.store.movements];
    return movement;
  }

  async getOverview() {
    const { orders, movements, auditLog, products } = this.store;
    const totalRevenue = orders
      .filter((o) => o.paymentStatus === 'Paid' || o.paymentStatus === 'Refunded')
      .reduce((sum, o) => sum + o.total, 0);
    const lowStockVariants = products.flatMap((p) => p.variants).filter((v) => v.stock <= this.store.settings.lowStockThreshold);
    return {
      totalRevenue,
      orderCount: orders.length,
      pendingOrders: orders.filter((o) => o.status === 'Pending Payment' || o.status === 'Paid').length,
      lowStockVariantCount: lowStockVariants.length,
      activeProductCount: products.filter((p) => p.status === 'Published').length,
      recentOrders: orders.slice(0, 5),
      recentMovements: movements.slice(0, 5),
      recentAudit: auditLog.slice(0, 5),
    };
  }

  async listProducts(): Promise<ProductRecord[]> {
    return this.store.products;
  }

  async saveFitProduct(product: FitProduct, actor: AdminUser): Promise<void> {
    this.assert(actor, 'canManageProducts');
    const catalogueProduct = PRODUCTS.find((item) => item.id === product.productId);
    if (!catalogueProduct) throw new DomainError('Produk tidak ditemukan di katalog.');
    const productRecord = this.store.products.find((item) => item.id === product.productId);
    if (!productRecord) throw new DomainError('Produk admin tidak ditemukan.');
    const expectedCategory = fitCategoryForProductCategory(catalogueProduct.category);
    if (!expectedCategory || product.category !== expectedCategory) {
      throw new DomainError('Kategori Fit Assistant tidak sesuai dengan produk katalog.');
    }
    if (!product.productId || !Array.isArray(product.sizes) || product.sizes.length === 0) {
      throw new DomainError('Produk dan setidaknya satu ukuran wajib tersedia.');
    }
    if (product.sizes.some((size) => !size || typeof size.sizeLabel !== 'string' || !size.sizeLabel.trim())) {
      throw new DomainError('Label ukuran tidak boleh kosong.');
    }
    const sizeLabels = product.sizes.map(
      (size) => `${size.variantLabel?.trim().toLowerCase() ?? '*'}:${size.sizeLabel.trim().toLowerCase()}`,
    );
    if (sizeLabels.some((label) => !label) || new Set(sizeLabels).size !== sizeLabels.length) {
      throw new DomainError('Label ukuran wajib unik dan tidak boleh kosong.');
    }
    for (const size of product.sizes) {
      if (
        !size ||
        typeof size.sizeLabel !== 'string' ||
        !Array.isArray(size.measurements) ||
        size.measurements.some((measurement) => !measurement || typeof measurement !== 'object')
      ) {
        throw new DomainError('Struktur ukuran produk tidak valid.');
      }
      if (!size.sizeLabel.trim() || !productRecord.variants.some((item) => item.size === size.sizeLabel)) {
        throw new DomainError(`Ukuran ${size.sizeLabel} tidak tersedia pada varian katalog.`);
      }
      if (Boolean(size.variantId) !== Boolean(size.variantLabel)) {
        throw new DomainError(`Varian ukuran ${size.sizeLabel} harus memiliki ID dan label yang sesuai.`);
      }
      const measurementTypes = size.measurements.map((measurement) => measurement.type);
      if (new Set(measurementTypes).size !== measurementTypes.length) {
        throw new DomainError(`Dimensi ukuran ${size.sizeLabel} tidak boleh duplikat.`);
      }
      if (size.variantId) {
        const variant = productRecord.variants.find((item) => item.id === size.variantId);
        if (!variant || variant.size !== size.sizeLabel || variant.color !== size.variantLabel) {
          throw new DomainError(`Varian untuk ukuran ${size.sizeLabel} tidak cocok dengan katalog.`);
        }
      }
      for (const measurement of size.measurements) {
        if (
          !Number.isFinite(measurement.min) ||
          !Number.isFinite(measurement.max) ||
          measurement.min <= 0 ||
          measurement.max < measurement.min ||
          measurement.unit !== 'cm' ||
          !measurement.source.trim() ||
          (measurement.verified && !measurement.verificationSource?.trim())
        ) {
          throw new DomainError('Pastikan nilai dan sumber ukuran valid; verifikasi memerlukan sumber pemeriksaan.');
        }
      }
    }
    if (product.enabled && getFitDataStatus(product) === 'Incomplete') {
      throw new DomainError('Produk tidak dapat diaktifkan sebelum semua dimensi penting terisi.');
    }
    if (product.enabled) {
      const assignedVariants = product.sizes.filter((size) => size.variantId);
      for (const variant of productRecord.variants.filter((item) => item.isActive)) {
        const hasMeasurementRow = product.sizes.some((size) =>
          size.variantId === variant.id ||
          (!size.variantId && size.sizeLabel === variant.size),
        );
        if (!hasMeasurementRow && assignedVariants.length > 0) {
          throw new DomainError(`Ukuran Fit Assistant untuk varian ${variant.color} / ${variant.size} belum lengkap.`);
        }
      }
    }
    storeFitProduct(product);
    this.audit(
      'product.fit.measurements.update',
      'product',
      product.productId,
      `Data Fit Assistant diperbarui untuk ${product.productId}`,
      actor,
      { sizeCount: product.sizes.length },
    );
  }

  async setProductStatus(productId: string, status: ProductRecord['status'], actor: AdminUser): Promise<ProductRecord> {
    this.assert(actor, 'canManageProducts');
    if (!['Published', 'Draft', 'Archived'].includes(status)) {
      throw new DomainError('Status produk tidak valid.');
    }
    const product = this.store.products.find((p) => p.id === productId);
    if (!product) throw new DomainError('Produk tidak ditemukan.');
    const before = product.status;
    product.status = status;
    this.audit('product.status', 'product', productId, `${product.name}: ${before} -> ${status}`, actor, { before, after: status });
    return product;
  }

  async listStockMovements(): Promise<StockMovement[]> {
    return this.store.movements;
  }

  async adjustStock(input: AdjustStockInput, actor: AdminUser): Promise<StockMovement> {
    this.assert(actor, 'canManageStock');
    if (input.note && (input.note.length > 500 || /[\r\n\t]/.test(input.note))) {
      throw new DomainError('Catatan perubahan stok tidak valid.');
    }
    if (input.idempotencyKey !== undefined
      && (!input.idempotencyKey.trim() || input.idempotencyKey.length > 200 || /[\r\n\t]/.test(input.idempotencyKey))) {
      throw new DomainError('Kunci idempotency perubahan stok tidak valid.');
    }
    const existingId = input.idempotencyKey === undefined
      ? undefined
      : this.stockIdempotency.get(input.idempotencyKey);
    if (existingId) {
      const existing = this.store.movements.find((movement) => movement.id === existingId);
      if (existing) return existing;
    }
    const movement = this.applyStockChange(input.variantId, input.delta, input.reason, input.note, actor);
    if (input.idempotencyKey !== undefined) this.stockIdempotency.set(input.idempotencyKey, movement.id);
    this.audit(
      'stock.adjust',
      'variant',
      input.variantId,
      `Stok ${movement.productName} (${movement.variantLabel}) ${movement.delta > 0 ? '+' : ''}${movement.delta} · ${movement.reason}`,
      actor,
      { before: movement.beforeStock, after: movement.afterStock, delta: movement.delta, reason: movement.reason }
    );
    return movement;
  }

  async listOrders(): Promise<OrderRecord[]> {
    return this.store.orders;
  }

  async transitionOrderStatus(orderId: string, nextStatus: OrderStatus, actor: AdminUser): Promise<OrderRecord> {
    this.assert(actor, 'canManageOrders');
    const order = this.store.orders.find((o) => o.id === orderId);
    if (!order) throw new DomainError('Order tidak ditemukan.');
    if (!canTransitionOrder(order.status, nextStatus)) {
      throw new DomainError(`Transisi ${ORDER_STATUS_LABELS[order.status]} -> ${ORDER_STATUS_LABELS[nextStatus]} tidak diizinkan.`);
    }
    if (nextStatus === 'Refunded') {
      const linkedReturn = this.store.returns.find((r) => r.orderId === order.id);
      if (!linkedReturn || linkedReturn.refundStatus !== 'Refunded') {
        throw new DomainError('Status Refunded hanya boleh ditandai setelah proses refund terverifikasi pada kasus retur.');
      }
    }
    const previous = order.status;
    order.status = nextStatus;
    order.updatedAt = new Date().toISOString();

    if (nextStatus === 'Return Requested') {
      const exists = this.store.returns.some((r) => r.orderId === order.id);
      if (!exists) {
        this.store.returns = [
          {
            id: this.nextId('return'),
            orderId: order.id,
            orderNumber: order.orderNumber,
            customerName: order.customerName,
            reason: 'Permintaan retur dari pelanggan',
            items: order.items,
            requestedAt: order.updatedAt,
            inspectionStatus: 'Pending',
            restocked: false,
            refundStatus: 'None',
          },
          ...this.store.returns,
        ];
      }
    }

    // Pelepasan stok hanya saat pembatalan final, bukan saat permintaan batal.
    if (nextStatus === 'Cancelled' && canReleaseStockOnCancel(previous)) {
      for (const item of order.items) {
        this.applyStockChange(item.variantId, item.qty, 'Order cancelled', `Pembatalan ${order.orderNumber}`, actor, {
          type: 'order',
          id: order.id,
        });
      }
    }

    this.audit('order.status_transition', 'order', order.id, `${order.orderNumber}: ${previous} -> ${nextStatus}`, actor, {
      before: previous,
      after: nextStatus,
    });
    return order;
  }

  async updateShippingStatus(
    orderId: string,
    shippingStatus: OrderRecord['shippingStatus'],
    manualTracking: string,
    actor: AdminUser
  ): Promise<OrderRecord> {
    this.assert(actor, 'canManageShipping');
    const order = this.store.orders.find((o) => o.id === orderId);
    if (!order) throw new DomainError('Order tidak ditemukan.');
    if (!['Not Shipped', 'Packed', 'Shipped', 'Delivered'].includes(shippingStatus)) {
      throw new DomainError('Status pengiriman tidak valid.');
    }
    if (order.status !== 'Processing' && order.status !== 'Shipped') {
      throw new DomainError('Status pengiriman hanya dapat diubah pada order Diproses atau Dikirim.');
    }
    const tracking = manualTracking.trim();
    if (tracking.length > 60 || /[\r\n\t]/.test(tracking)) {
      throw new DomainError('Nomor resi manual tidak valid (maks. 60 karakter).');
    }
    const previous = order.shippingStatus;
    order.shippingStatus = shippingStatus;
    order.trackingNumber = tracking || undefined;
    order.updatedAt = new Date().toISOString();
    if (shippingStatus === 'Shipped' && order.status === 'Processing') {
      order.status = 'Shipped';
    }
    this.audit('shipping.manual_update', 'order', order.id, `${order.orderNumber}: ${previous} -> ${shippingStatus} (manual, tanpa integrasi carrier)`, actor, {
      before: previous,
      after: shippingStatus,
      tracking: tracking || null,
    });
    return order;
  }

  async listReturns(): Promise<ReturnCase[]> {
    return this.store.returns;
  }

  async inspectReturn(caseId: string, decision: 'Approved' | 'Rejected', note: string, actor: AdminUser): Promise<ReturnCase> {
    this.assert(actor, 'canManageOrders');
    const returnCase = this.store.returns.find((r) => r.id === caseId);
    if (!returnCase) throw new DomainError('Kasus retur tidak ditemukan.');
    if (!['Approved', 'Rejected'].includes(decision)) {
      throw new DomainError('Keputusan inspeksi tidak valid.');
    }
    if (returnCase.inspectionStatus !== 'Pending') {
      throw new DomainError('Inspeksi sudah dilakukan pada kasus retur ini.');
    }
    returnCase.inspectionStatus = decision;
    returnCase.inspectionNote = note.trim() || undefined;
    returnCase.inspectedBy = actor.name;
    returnCase.inspectedAt = new Date().toISOString();
    this.audit('return.inspection', 'return', caseId, `Inspeksi ${returnCase.orderNumber}: ${decision}`, actor, {
      decision,
      note: returnCase.inspectionNote ?? null,
    });
    return returnCase;
  }

  async restockReturn(caseId: string, actor: AdminUser): Promise<ReturnCase> {
    this.assert(actor, 'canManageOrders');
    this.assert(actor, 'canManageStock');
    const returnCase = this.store.returns.find((r) => r.id === caseId);
    if (!returnCase) throw new DomainError('Kasus retur tidak ditemukan.');
    if (returnCase.inspectionStatus !== 'Approved') {
      throw new DomainError('Restok hanya diperbolehkan setelah inspeksi disetujui.');
    }
    if (returnCase.restocked) {
      throw new DomainError('Barang retur ini sudah direstok.');
    }
    // Restok dicatat terpisah dari refund; tidak mengubah status pembayaran.
    for (const item of returnCase.items) {
      this.applyStockChange(item.variantId, item.qty, 'Return received', `Restok retur ${returnCase.orderNumber}`, actor, {
        type: 'return',
        id: returnCase.id,
      });
    }
    returnCase.restocked = true;
    returnCase.restockedAt = new Date().toISOString();
    this.audit('return.restock', 'return', caseId, `Restok ${returnCase.orderNumber} selesai (terpisah dari refund)`, actor);
    return returnCase;
  }

  async markRefundProcessed(caseId: string, reference: string, actor: AdminUser): Promise<ReturnCase> {
    this.assert(actor, 'canManageOrders');
    const returnCase = this.store.returns.find((r) => r.id === caseId);
    if (!returnCase) throw new DomainError('Kasus retur tidak ditemukan.');
    if (returnCase.refundStatus !== 'None') {
      throw new DomainError('Refund sudah dicatat pada kasus ini.');
    }
    const order = this.store.orders.find((o) => o.id === returnCase.orderId);
    if (!order || (order.status !== 'Returned' && order.status !== 'Refunded')) {
      throw new DomainError('Refund hanya dapat dicatat setelah order berstatus Retur Diterima.');
    }
    const ref = reference.trim();
    if (!ref || ref.length > 80 || /[\r\n\t]/.test(ref)) {
      throw new DomainError('Referensi refund wajib diisi (maks. 80 karakter).');
    }
    // DEMO: tidak ada verifikasi gateway nyata, hanya pencatatan manual.
    returnCase.refundStatus = 'Refunded';
    returnCase.refundReference = ref;
    returnCase.refundedAt = new Date().toISOString();
    order.paymentStatus = 'Refunded';
    order.status = 'Refunded';
    order.updatedAt = returnCase.refundedAt;
    this.audit('refund.recorded_demo', 'return', caseId, `Refund dicatat untuk ${returnCase.orderNumber}`, actor, {
      reference: returnCase.refundReference,
    });
    return returnCase;
  }

  async listCustomers(): Promise<CustomerRecord[]> {
    return this.store.customers;
  }

  async listContent(): Promise<ContentBlock[]> {
    return this.store.content.map((block) => ({
      ...block,
      isPublished: block.isPublished ?? true,
    }));
  }

  async updateContent(
    id: string,
    title: string,
    body: string,
    actor: AdminUser,
    isPublished?: boolean,
  ): Promise<ContentBlock> {
    this.assert(actor, 'canManageContent');
    const block = this.store.content.find((c) => c.id === id);
    if (!block) throw new DomainError('Blok konten tidak ditemukan.');
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle || cleanTitle.length > 120 || !cleanBody || cleanBody.length > 4000) {
      throw new DomainError('Judul (1-120) atau isi (1-4000) konten tidak valid.');
    }
    block.title = cleanTitle;
    block.body = cleanBody;
    if (typeof isPublished === 'boolean') block.isPublished = isPublished;
    block.updatedAt = new Date().toISOString();
    block.updatedBy = actor.name;
    this.audit('content.update', 'content', id, `Konten ${block.section} diperbarui`, actor);
    return block;
  }

  async listShippingMethods(): Promise<ShippingMethod[]> {
    return this.store.shippingMethods;
  }

  async listAdmins(): Promise<AdminUser[]> {
    return this.store.admins;
  }

  async setAdminStatus(adminId: string, status: AdminUser['status'], actor: AdminUser): Promise<AdminUser> {
    this.assert(actor, 'canManageAdmins');
    const admin = this.store.admins.find((a) => a.id === adminId);
    if (!admin) throw new DomainError('Admin tidak ditemukan.');
    if (admin.id === actor.id && status === 'Inactive') {
      throw new DomainError('Tidak dapat menonaktifkan akun sendiri.');
    }
    if (admin.role === 'Owner' && status === 'Inactive' && this.store.admins.filter((a) => a.role === 'Owner' && a.status === 'Active').length <= 1) {
      throw new DomainError('Minimal satu Owner aktif harus tersisa.');
    }
    const before = admin.status;
    admin.status = status;
    this.audit('admin.status', 'admin', adminId, `${admin.name}: ${before} -> ${status}`, actor, { before, after: status });
    return admin;
  }

  async listAuditLog(): Promise<AuditLogRecord[]> {
    return this.store.auditLog;
  }

  async getSettings(): Promise<AdminSettings> {
    return this.store.settings;
  }

  async updateSettings(patch: Partial<AdminSettings>, actor: AdminUser): Promise<AdminSettings> {
    this.assert(actor, 'canManageSettings');
    const storeName = patch.storeName?.trim() ?? this.store.settings.storeName;
    const supportEmail = patch.supportEmail?.trim() ?? this.store.settings.supportEmail;
    const supportPhone = patch.supportPhone?.trim() ?? this.store.settings.supportPhone;
    const lowStockThreshold = patch.lowStockThreshold ?? this.store.settings.lowStockThreshold;
    if (!storeName || storeName.length > 80) throw new DomainError('Nama toko tidak valid.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) throw new DomainError('Email support tidak valid.');
    if (supportPhone.length > 30 || /[\r\n\t]/.test(supportPhone)) {
      throw new DomainError('Telepon support tidak valid (maks. 30 karakter).');
    }
    if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0 || lowStockThreshold > 1000) {
      throw new DomainError('Ambang stok rendah harus 0-1000.');
    }
    // Integration flags remain read-only in both adapters. Preserve their
    // current values instead of silently resetting a previously set flag.
    this.store.settings = {
      ...this.store.settings,
      storeName,
      supportEmail,
      supportPhone,
      lowStockThreshold,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    this.audit('settings.update', 'settings', 'global', 'Pengaturan toko diperbarui', actor);
    return this.store.settings;
  }
}

const demoService = new DemoAdminDataService();
const supabaseService: AdminDataService | null = isSupabaseConfigured && supabase
  ? new SupabaseAdminDataService(supabase)
  : null;

export function getAdminDataService(): AdminDataService {
  // Supabase is used whenever the browser is configured. Demo data remains
  // available only for local development without a backend connection.
  return supabaseService ?? demoService;
}

export { SupabaseAdminDataService } from './supabaseService';
