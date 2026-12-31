import { useState } from 'react';
import { useAsyncData } from '../lib/useAsyncData';
import { formatDateTime } from '../lib/format';
import { contentSectionLabel } from '../lib/siteApi';
import { getAdminDataService } from '../lib/service';
import type { AdminUser, ContentBlock } from '../types/admin';
import { appendContentParagraph } from '../lib/siteValidation';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  InlineAlert,
  LoadingState,
  PageHeader,
  inputClass,
} from '../components/ui';

type Feedback = { error?: string; success?: string };

export function ContentPage({ isDemo = false, actor }: { isDemo?: boolean; actor?: AdminUser }) {
  const service = getAdminDataService();
  const { data, loading, error, reload } = useAsyncData(async () => {
    if (isDemo) return [] as ContentBlock[];
    return service.listContent();
  }, [isDemo]);
  const [editing, setEditing] = useState<ContentBlock | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [paragraph, setParagraph] = useState('');
  const [published, setPublished] = useState(true);
  const [feedback, setFeedback] = useState<Feedback>({});
  const [busy, setBusy] = useState(false);

  const startEdit = (block: ContentBlock) => {
    setFeedback({});
    setEditing(block);
    setTitle(block.title);
    setBody(block.body);
    setParagraph('');
    setPublished(block.isPublished ?? true);
  };

  const addParagraph = () => {
    setFeedback({});
    try {
      const nextBody = appendContentParagraph(body, paragraph);
      setBody(nextBody);
      setParagraph('');
      setFeedback({ success: 'Paragraf baru ditambahkan. Periksa lalu simpan perubahan.' });
    } catch (err) {
      setFeedback({ error: err instanceof Error ? err.message : 'Gagal menambahkan paragraf.' });
    }
  };

  const save = async () => {
    if (!editing) return;
    if (!actor) {
      setFeedback({ error: 'Sesi admin tidak tersedia. Masuk kembali untuk menyimpan perubahan.' });
      return;
    }
    setFeedback({});
    setBusy(true);
    try {
      await service.updateContent(editing.id, title, body, actor, published);
      setFeedback({
        success: published
          ? `Teks "${contentSectionLabel(editing.id)}" tersimpan dan tampil di website.`
          : `Draft "${contentSectionLabel(editing.id)}" tersimpan dan belum tampil di website.`,
      });
      setEditing(null);
      reload();
    } catch (err) {
      setFeedback({ error: err instanceof Error ? err.message : 'Gagal menyimpan teks.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        live={!isDemo}
        title="Teks Website"
        subtitle="Tambah judul dan paragraf pada bagian informasi yang sudah ada. Simpan sebagai draft atau tampilkan setelah diperiksa."
      />
      <InlineAlert {...feedback} />
      {loading && <LoadingState label="Memuat teks website…" />}
      {error && (
        <div className="mb-4">
          <InlineAlert error={error} />
          <Button variant="secondary" className="min-h-11" onClick={reload}>Coba lagi</Button>
        </div>
      )}
      {!loading && !error && !isDemo && (data ?? []).length === 0 && (
        <EmptyState title="Belum ada teks website" description="Bagian informasi yang sudah tersedia akan muncul di sini." />
      )}
      {!loading && !error && isDemo && (data ?? []).length === 0 && (
        <EmptyState title="Teks website belum tersedia" description="Teks akan tersimpan setelah database tersambung." />
      )}
      {!loading && !error && (data ?? []).length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {(data ?? []).map((block) => (
            <div key={block.id} className="rounded-2xl border border-line bg-card/80 p-5 shadow-[0_6px_16px_rgba(41,39,35,0.08)]">
              <div className="mb-2 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-plum">{contentSectionLabel(block.id)}</p>
                  <div className="mt-2">
                    <Badge tone={block.isPublished ? 'positive' : 'warning'}>
                      {block.isPublished ? 'Tampil' : 'Draft'}
                    </Badge>
                  </div>
                </div>
                <Button variant="secondary" className="min-h-11 px-3" onClick={() => startEdit(block)}>Ubah</Button>
              </div>
              <h2 className="font-editorial text-2xl text-ink">{block.title}</h2>
              <p className="mt-2 whitespace-pre-line text-sm text-muted line-clamp-4">{block.body}</p>
              <p className="mt-4 text-[11px] text-subtle">Terakhir diubah {formatDateTime(block.updatedAt)}</p>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="mt-6">
          <div className="space-y-4 rounded-2xl border border-line bg-card/80 p-6 shadow-[0_6px_16px_rgba(41,39,35,0.08)]">
            <div>
              <h2 className="font-editorial text-2xl">Ubah {contentSectionLabel(editing.id)}</h2>
              <p className="mt-1 text-xs text-muted">Perubahan hanya berlaku pada bagian informasi ini, bukan membuat section baru.</p>
            </div>
            <Field label="Judul">
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={inputClass} />
            </Field>
            <Field label="Isi teks" hint="Pisahkan paragraf dengan satu baris kosong. Maksimal 4000 karakter.">
              <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} rows={6} className={inputClass} />
            </Field>

            <div className="rounded-xl border border-line bg-surface/30 p-3">
              <Field label="Paragraf baru (opsional)" hint="Tambahkan paragraf ke akhir teks yang sudah ada.">
                <textarea
                  value={paragraph}
                  onChange={(e) => setParagraph(e.target.value)}
                  maxLength={4000}
                  rows={2}
                  className={inputClass}
                  placeholder="Tulis paragraf baru di sini…"
                />
              </Field>
              <Button
                variant="secondary"
                className="mt-3 min-h-11"
                disabled={busy || !paragraph.trim()}
                onClick={addParagraph}
              >
                Tambahkan paragraf
              </Button>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface/30 p-3 text-xs text-ink">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#41393B]"
              />
              <span>
                <span className="block font-medium">Tampilkan bagian ini di website</span>
                <span className="mt-1 block text-muted">Jika tidak dicentang, teks disimpan sebagai draft dan tidak ditampilkan publik.</span>
              </span>
            </label>

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" className="min-h-11" onClick={() => setEditing(null)}>Batal</Button>
              <Button className="min-h-11" onClick={save} disabled={busy}>
                {busy ? 'Menyimpan…' : published ? 'Simpan & tampilkan' : 'Simpan draft'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
