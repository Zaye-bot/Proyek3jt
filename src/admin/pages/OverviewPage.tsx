import { getAdminDataService } from '../lib/service';
import { useAsyncData } from '../lib/useAsyncData';
import { formatDateTime, formatDelta, formatIDR, STOCK_REASON_LABELS } from '../lib/format';
import { ORDER_STATUS_LABELS } from '../lib/orderRules';
import { Badge, Card, DataTable, LoadingState, PageHeader, StatCard, Td, Th } from '../components/ui';

export function OverviewPage() {
  const service = getAdminDataService();
  const { data, loading, error } = useAsyncData(() => service.getOverview());

  return (
    <div>
      <PageHeader
        title="Beranda"
        subtitle="Ringkasan pesanan, stok, dan aktivitas toko."
      />
      <Card className="mb-6 border-dashed bg-surface/40">
        <p className="text-xs leading-relaxed text-muted">
          <strong className="text-ink">Mulai dari menu di samping:</strong> buka <span className="font-medium text-ink">Produk &amp; Foto</span> untuk mengubah katalog atau{' '}
          <span className="font-medium text-ink">Pesanan</span> untuk memproses pesanan.
        </p>
      </Card>
      {loading && <LoadingState />}
      {error && <p className="text-sm text-[#8A3535]">{error}</p>}
      {data && (
        <div className="space-y-6">
          <div className="motion-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Omzet" value={data.totalRevenue} formatValue={formatIDR} hint="Pesanan yang sudah dibayar atau dikembalikan" />
            <StatCard label="Total Pesanan" value={data.orderCount} hint="Jumlah pesanan dalam daftar" />
            <StatCard label="Perlu Diproses" value={data.pendingOrders} hint="Menunggu pembayaran atau sudah dibayar" />
            <StatCard label="Stok Rendah" value={data.lowStockVariantCount} hint="Jumlah stok sama atau kurang dari batas" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-4 font-editorial text-lg font-semibold tracking-tight">Pesanan Terbaru</h2>
              <DataTable>
                <thead>
                  <tr>
                    <Th>Nomor Pesanan</Th>
                    <Th>Pelanggan</Th>
                    <Th>Total</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((order) => (
                    <tr key={order.id}>
                      <Td className="font-medium">{order.orderNumber}</Td>
                      <Td>{order.customerName}</Td>
                      <Td className="tabular-price">{formatIDR(order.total)}</Td>
                      <Td><Badge tone="neutral">{ORDER_STATUS_LABELS[order.status]}</Badge></Td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </Card>

            <Card>
              <h2 className="mb-4 font-editorial text-lg font-semibold tracking-tight">Perubahan Stok Terbaru</h2>
              <DataTable>
                <thead>
                  <tr>
                    <Th>Waktu</Th>
                    <Th>Produk / Varian</Th>
                    <Th>Perubahan</Th>
                    <Th>Alasan</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentMovements.map((movement) => (
                    <tr key={movement.id}>
                      <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(movement.createdAt)}</Td>
                      <Td>
                        <p className="font-medium">{movement.productName}</p>
                        <p className="text-xs text-muted">{movement.variantLabel}</p>
                      </Td>
                      <Td className="tabular-price font-semibold">{formatDelta(movement.delta)}</Td>
                      <Td className="text-xs">{STOCK_REASON_LABELS[movement.reason]}</Td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </Card>
          </div>

        </div>
      )}
    </div>
  );
}
