import { useState } from 'react';
import { Truck } from 'lucide-react';
import { getAdminDataService } from '../lib/service';
import { useAsyncData } from '../lib/useAsyncData';
import { formatDateTime } from '../lib/format';
import { ORDER_STATUS_LABELS } from '../lib/orderRules';
import type { AdminUser, OrderRecord } from '../types/admin';
import { Badge, Button, Card, DataTable, Field, InlineAlert, LoadingState, Modal, PageHeader, Td, Th, inputClass } from '../components/ui';

const SHIPPING_STATUS_LABELS: Record<OrderRecord['shippingStatus'], string> = {
  'Not Shipped': 'Belum Dikirim',
  Packed: 'Dikemas',
  Shipped: 'Dikirim',
  Delivered: 'Terkirim',
};

export function ShippingPage({ actor }: { actor: AdminUser }) {
  const service = getAdminDataService();
  const { data, loading, error, reload } = useAsyncData(async () => ({
    orders: await service.listOrders(),
    methods: await service.listShippingMethods(),
  }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tracking, setTracking] = useState('');
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});
  const [busy, setBusy] = useState(false);

  const selected = (data?.orders ?? []).find((o) => o.id === selectedId) ?? null;

  const update = async (order: OrderRecord, shippingStatus: OrderRecord['shippingStatus']) => {
    setFeedback({});
    setBusy(true);
    try {
      await service.updateShippingStatus(order.id, shippingStatus, tracking, actor);
        setFeedback({ success: `${order.orderNumber}: status ${SHIPPING_STATUS_LABELS[shippingStatus]} dicatat.` });
      setSelectedId(null);
      setTracking('');
      reload();
    } catch (err) {
      setFeedback({ error: err instanceof Error ? err.message : 'Gagal memperbarui pengiriman.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pengiriman"
        subtitle="Lihat pesanan yang perlu dikirim dan catat status pengiriman serta nomor resi secara manual."
      />
      <InlineAlert {...feedback} />
      {loading && <LoadingState />}
      {error && <InlineAlert error={error} />}
      {!loading && (
        <div className="space-y-6">
          <Card>
            <div className="mb-3 flex items-center gap-2">
              <Truck size={18} className="text-ink" />
              <h2 className="font-editorial text-xl font-semibold">Metode Pengiriman</h2>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {(data?.methods ?? []).map((method) => (
                <div key={method.id} className="rounded-xl border border-line bg-surface/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{method.name}</p>
                    <Badge tone={method.integrated ? 'positive' : 'warning'}>
                      {method.integrated ? 'Terintegrasi' : 'Belum Terhubung'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">{method.note}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="mb-3 font-editorial text-xl font-semibold">Pesanan yang Perlu Dikirim</h2>
            <DataTable>
              <thead>
                <tr>
                  <Th>Pesanan</Th>
                  <Th>Pelanggan / Alamat</Th>
                  <Th>Status Pesanan</Th>
                  <Th>Status Pengiriman</Th>
                  <Th>Nomor Resi</Th>
                  <Th>Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {(data?.orders ?? []).map((order) => (
                  <tr key={order.id}>
                    <Td className="font-medium">{order.orderNumber}</Td>
                    <Td className="max-w-xs text-xs">
                      <p>{order.customerName}</p>
                      <p className="text-muted">{order.address}</p>
                      <p className="text-[11px] text-subtle">{formatDateTime(order.createdAt)}</p>
                    </Td>
                    <Td className="text-xs">{ORDER_STATUS_LABELS[order.status]}</Td>
                    <Td><Badge>{SHIPPING_STATUS_LABELS[order.shippingStatus]}</Badge></Td>
                    <Td className="font-mono text-xs text-muted">{order.trackingNumber || '-'}</Td>
                    <Td>
                      <Button
                        variant="secondary"
                        className="px-2.5 py-1.5"
                        disabled={order.status !== 'Processing' && order.status !== 'Shipped'}
                        onClick={() => {
                          setFeedback({});
                          setTracking(order.trackingNumber ?? '');
                          setSelectedId(order.id);
                        }}
                      >
                        Catat Pengiriman
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </Card>
        </div>
      )}

      <Modal open={selected !== null} title={selected ? `Pengiriman ${selected.orderNumber}` : ''} onClose={() => setSelectedId(null)}>
        {selected && (
          <div className="space-y-4">
            <div className="rounded-xl bg-surface/60 p-3 text-xs text-muted">
              <p className="font-medium text-ink">{selected.customerName}</p>
              <p>{selected.address}</p>
              <p className="mt-1">Status pesanan saat ini: {ORDER_STATUS_LABELS[selected.status]}</p>
            </div>
            <Field label="Nomor resi (opsional)" hint="Isi nomor resi dari kurir jika sudah tersedia.">
              <input value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={60} className={inputClass} placeholder="Diisi oleh petugas" />
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" disabled={busy} onClick={() => update(selected, 'Packed')}>Tandai Dikemas</Button>
              <Button disabled={busy} onClick={() => update(selected, 'Shipped')}>Tandai Dikirim</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
