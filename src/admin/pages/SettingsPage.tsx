import { useState } from 'react';
import { getAdminDataService } from '../lib/service';
import { useAsyncData } from '../lib/useAsyncData';
import { formatDateTime } from '../lib/format';
import type { AdminUser } from '../types/admin';
import { Button, Card, Field, InlineAlert, LoadingState, PageHeader, inputClass } from '../components/ui';

export function SettingsPage({ actor }: { actor: AdminUser }) {
  const service = getAdminDataService();
  const { data, loading, error, reload } = useAsyncData(() => service.getSettings());
  const [storeName, setStoreName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});
  const [busy, setBusy] = useState(false);

  const startEdit = () => {
    if (!data) return;
    setFeedback({});
    setStoreName(data.storeName);
    setSupportEmail(data.supportEmail);
    setSupportPhone(data.supportPhone);
    setLowStockThreshold(String(data.lowStockThreshold));
    setEditing(true);
  };

  const save = async () => {
    setFeedback({});
    setBusy(true);
    try {
      await service.updateSettings(
        {
          storeName,
          supportEmail,
          supportPhone,
          lowStockThreshold: Number(lowStockThreshold),
        },
        actor
      );
      setFeedback({ success: 'Perubahan pengaturan dicatat.' });
      setEditing(false);
      reload();
    } catch (err) {
      setFeedback({ error: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pengaturan Toko"
        subtitle="Ubah nama toko, kontak layanan pelanggan, dan batas stok rendah."
      />
      <InlineAlert {...feedback} />
      {loading && <LoadingState />}
      {error && <InlineAlert error={error} />}
      {!loading && data && (
        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-editorial text-2xl text-ink">Profil Toko</h2>
              {!editing && <Button onClick={startEdit}>Ubah</Button>}
            </div>
            {editing ? (
              <div className="space-y-4">
                <Field label="Nama toko">
                  <input value={storeName} onChange={(e) => setStoreName(e.target.value)} maxLength={80} className={inputClass} />
                </Field>
                <Field label="Email layanan pelanggan">
                  <input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className={inputClass} />
                </Field>
                <Field label="Telepon layanan pelanggan (opsional)">
                  <input type="tel" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} maxLength={30} className={inputClass} />
                </Field>
                <Field label="Ambang stok rendah" hint="Varian dengan stok ≤ angka ini ditandai stok rendah.">
                  <input type="number" min={0} max={1000} step={1} value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} className={inputClass} />
                </Field>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setEditing(false)}>Batal</Button>
                  <Button onClick={save} disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</Button>
                </div>
              </div>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-muted">Nama toko</dt><dd className="font-medium">{data.storeName}</dd></div>
                <div><dt className="text-xs text-muted">Email support</dt><dd className="font-medium">{data.supportEmail}</dd></div>
                <div><dt className="text-xs text-muted">Telepon support</dt><dd className="font-medium">{data.supportPhone || '-'}</dd></div>
                <div><dt className="text-xs text-muted">Ambang stok rendah</dt><dd className="font-medium">{data.lowStockThreshold}</dd></div>
                <div><dt className="text-xs text-muted">Mata uang</dt><dd className="font-medium">{data.currency}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-muted">Diperbarui</dt><dd className="text-xs">{formatDateTime(data.updatedAt)} · {data.updatedBy}</dd></div>
              </dl>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-editorial text-2xl text-ink">Status Integrasi & Modul</h2>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              {[
                ['Gateway Pembayaran', data.paymentGatewayIntegrated],
                ['Provider Pengiriman', data.shippingProviderIntegrated],
                ['Modul Promosi (MVP)', data.promotionModuleEnabled],
              ].map(([label, enabled]) => (
                <div key={String(label)} className="rounded-xl border border-line bg-surface/40 p-3">
                  <p className="font-medium text-ink">{label}</p>
                  <p className="mt-1 text-muted">{enabled ? 'Aktif' : 'Nonaktif / Belum Terintegrasi'}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-muted">
              Flag di atas tidak dapat dinyalakan dari UI. Perubahan status integrasi memerlukan persetujuan pemilik, konfigurasi backend, dan verifikasi server-side.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
