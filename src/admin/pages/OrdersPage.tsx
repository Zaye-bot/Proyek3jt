import { useState } from 'react';
import { getAdminDataService } from '../lib/service';
import { useAsyncData } from '../lib/useAsyncData';
import { formatDateTime, formatIDR } from '../lib/format';
import { ALLOWED_ORDER_TRANSITIONS, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '../lib/orderRules';
import type { AdminUser, OrderRecord, OrderStatus } from '../types/admin';
import { Badge, Button, DataTable, InlineAlert, LoadingState, Modal, PageHeader, Td, Th } from '../components/ui';

export function OrdersPage({ actor }: { actor: AdminUser }) {
  const service = getAdminDataService();
  const { data, loading, error, reload } = useAsyncData(() => service.listOrders());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});
  const [busy, setBusy] = useState(false);

  const selected = (data ?? []).find((o) => o.id === selectedId) ?? null;

  const transition = async (order: OrderRecord, next: OrderStatus) => {
    setFeedback({});
    setBusy(true);
    try {
      await service.transitionOrderStatus(order.id, next, actor);
      setFeedback({ success: `${order.orderNumber} -> ${ORDER_STATUS_LABELS[next]}` });
      reload();
    } catch (err) {
      setFeedback({ error: err instanceof Error ? err.message : 'Transisi ditolak.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pesanan"
        subtitle="Lihat detail pesanan dan ubah statusnya sesuai tahapan. Status pembayaran tidak bisa diubah manual."
      />
      <InlineAlert {...feedback} />
      {loading && <LoadingState />}
      {error && <InlineAlert error={error} />}
      {!loading && (
        <DataTable>
          <thead>
            <tr>
              <Th>Nomor Pesanan</Th>
              <Th>Pelanggan</Th>
              <Th>Total</Th>
              <Th>Status Pesanan</Th>
              <Th>Status Pembayaran</Th>
              <Th>Aksi</Th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((order) => (
              <tr key={order.id}>
                <Td className="font-medium">{order.orderNumber}</Td>
                <Td>
                  <p>{order.customerName}</p>
                  <p className="text-xs text-muted">{formatDateTime(order.createdAt)}</p>
                </Td>
                <Td className="tabular-price">{formatIDR(order.total)}</Td>
                <Td><Badge tone={order.status === 'Cancelled' ? 'danger' : order.status === 'Completed' ? 'positive' : 'neutral'}>{ORDER_STATUS_LABELS[order.status]}</Badge></Td>
                <Td><Badge tone={order.paymentStatus === 'Paid' ? 'positive' : 'warning'}>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</Badge></Td>
                <Td><Button variant="secondary" className="px-2.5 py-1.5" onClick={() => { setFeedback({}); setSelectedId(order.id); }}>Lihat</Button></Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <Modal open={selected !== null} title={selected ? `Pesanan ${selected.orderNumber}` : ''} onClose={() => setSelectedId(null)}>
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface/60 p-3 text-xs">
              <div>
                <p className="text-muted">Pelanggan</p>
                <p className="font-medium text-ink">{selected.customerName}</p>
                <p>{selected.customerPhone}</p>
              </div>
              <div>
                <p className="text-muted">Pembayaran</p>
                <p className="font-medium text-ink">{PAYMENT_STATUS_LABELS[selected.paymentStatus]}</p>
                <p className="text-muted">Subtotal {formatIDR(selected.subtotal)} + Ongkir {formatIDR(selected.shippingFee)}</p>
              </div>
              <div className="col-span-2">
                <p className="text-muted">Alamat</p>
                <p>{selected.address}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Produk yang dipesan</p>
              {selected.items.map((item) => (
                <div key={item.variantId} className="flex justify-between border-b border-line py-2 text-xs">
                  <span>{item.productName} · {item.variantLabel} × {item.qty}</span>
                  <span className="tabular-price">{formatIDR(item.price * item.qty)}</span>
                </div>
              ))}
              <p className="mt-2 text-right font-semibold tabular-price">Total {formatIDR(selected.total)}</p>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Ubah status pesanan</p>
              <div className="flex flex-wrap gap-2">
                {ALLOWED_ORDER_TRANSITIONS[selected.status].length === 0 && (
                  <p className="text-xs text-muted">Tidak ada perubahan status untuk pesanan ini.</p>
                )}
                {ALLOWED_ORDER_TRANSITIONS[selected.status].map((next) => (
                  <Button key={next} variant="secondary" disabled={busy} onClick={() => transition(selected, next)}>
                    {ORDER_STATUS_LABELS[next]}
                  </Button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-muted">
                Harga dan total tidak bisa diubah di halaman ini. Status pembayaran hanya berubah setelah pembayaran terverifikasi.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
