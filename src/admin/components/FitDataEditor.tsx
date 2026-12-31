import { useState } from 'react';
import { fitCategoryForProductCategory, makeFitMeasurement } from '../../fit/productFitData';
import type {
  FitCategory,
  FitMeasurement,
  FitProduct,
  FitSize,
  MeasurementType,
} from '../../fit/recommendation';
import { getFitDataStatus } from '../../fit/recommendation';
import type { ProductVariant } from '../types/admin';
import { Badge, Button, inputClass } from './ui';

const MEASUREMENT_TYPES: MeasurementType[] = [
  'bust', 'waist', 'hips', 'length', 'sleeve', 'shoulder', 'armhole', 'inseam',
];

const STATUS_TONE = {
  Complete: 'positive',
  Incomplete: 'warning',
  'Needs Verification': 'neutral',
} as const;

export function createEmptyFitProduct(
  productId: string,
  category: string,
  labels: string[],
): FitProduct {
  // Unknown categories remain editable as an incomplete draft, but the live
  // adapter rejects saving them until the catalog category is corrected.
  const fitCategory: FitCategory = fitCategoryForProductCategory(category) ?? 'tops';
  return {
    productId,
    category: fitCategory,
    enabled: false,
    sizes: labels.map((sizeLabel) => ({ sizeLabel, measurements: [] })),
  };
}

export function FitDataEditor({
  initialProduct,
  variants,
  onSave,
}: {
  initialProduct: FitProduct;
  variants: ProductVariant[];
  onSave: (product: FitProduct) => Promise<void>;
}) {
  const [product, setProduct] = useState(initialProduct);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const status = getFitDataStatus(product);

  const updateSize = (index: number, size: FitSize) => {
    setProduct((current) => ({
      ...current,
      sizes: current.sizes.map((item, itemIndex) => itemIndex === index ? size : item),
    }));
  };

  const updateMeasurement = (
    sizeIndex: number,
    measurementIndex: number,
    measurement: FitMeasurement,
  ) => {
    const selectedSize = product.sizes[sizeIndex];
    updateSize(sizeIndex, {
      ...selectedSize,
      measurements: selectedSize.measurements.map((item, itemIndex) =>
        itemIndex === measurementIndex ? measurement : item),
    });
  };

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      await onSave(product);
      setMessage('Data Fit Assistant tersimpan.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Gagal menyimpan data.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Kelengkapan data Fit Assistant</p>
          <Badge tone={STATUS_TONE[status]}>{status}</Badge>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={product.enabled}
            onChange={(event) => setProduct((current) => ({ ...current, enabled: event.target.checked }))}
          />
          Aktifkan untuk rekomendasi
        </label>
      </div>

      <p className="text-xs leading-5 text-muted">
        Masukkan lingkar pakaian aktual dalam cm, bukan ukuran tubuh pemakai. Penanda verified membutuhkan catatan sumber pemeriksaan. Aktifkan produk hanya setelah dimensi lengkap.
      </p>
      {product.sizes.map((size, sizeIndex) => (
        <section key={`${size.sizeLabel}-${sizeIndex}`} className="border-t border-line pt-3">
          <div className="flex items-center gap-2">
            <input
              aria-label="Label ukuran"
              value={size.sizeLabel}
              onChange={(event) => updateSize(sizeIndex, { ...size, sizeLabel: event.target.value })}
              className={`${inputClass} max-w-32`}
            />
            <label className="sr-only" htmlFor={`fit-variant-${sizeIndex}`}>Varian warna untuk ukuran</label>
            <select
              id={`fit-variant-${sizeIndex}`}
              value={size.variantId ?? ''}
              onChange={(event) => {
                const variant = variants.find((item) => item.id === event.target.value);
                updateSize(sizeIndex, {
                  ...size,
                  variantId: variant?.id || undefined,
                  variantLabel: variant?.color || undefined,
                });
              }}
              className={`${inputClass} max-w-56`}
            >
              <option value="">Semua varian / ukuran bersama</option>
              {variants
                .filter((variant) => variant.size === size.sizeLabel)
                .map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.color} · {variant.size}
                  </option>
                ))}
            </select>
            <Button
              variant="secondary"
              className="px-2 py-1"
              onClick={() => setProduct((current) => ({
                ...current,
                sizes: current.sizes.filter((_, index) => index !== sizeIndex),
              }))}
              aria-label={`Hapus ukuran ${size.sizeLabel}`}
            >
              Hapus ukuran
            </Button>
          </div>
          <div className="mt-3 space-y-2">
            {size.measurements.map((measurement, measurementIndex) => (
              <div key={`${measurement.type}-${measurementIndex}`} className="grid gap-2 sm:grid-cols-[1fr_6rem_6rem_auto_auto] sm:items-center">
                <label className="sr-only" htmlFor={`${sizeIndex}-${measurementIndex}-type`}>Jenis ukuran</label>
                <select
                  id={`${sizeIndex}-${measurementIndex}-type`}
                  value={measurement.type}
                  onChange={(event) => updateMeasurement(sizeIndex, measurementIndex, {
                    ...measurement,
                    type: event.target.value as MeasurementType,
                  })}
                  className={inputClass}
                >
                  {MEASUREMENT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <input
                  aria-label={`Nilai minimum ${measurement.type} cm`}
                  type="number"
                  min="1"
                  step="0.1"
                  value={measurement.min}
                  onChange={(event) => updateMeasurement(sizeIndex, measurementIndex, {
                    ...measurement,
                    min: Number(event.target.value),
                  })}
                  className={inputClass}
                />
                <input
                  aria-label={`Nilai maksimum ${measurement.type} cm`}
                  type="number"
                  min="1"
                  step="0.1"
                  value={measurement.max}
                  onChange={(event) => updateMeasurement(sizeIndex, measurementIndex, {
                    ...measurement,
                    max: Number(event.target.value),
                  })}
                  className={inputClass}
                />
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={measurement.verified}
                    onChange={(event) => updateMeasurement(sizeIndex, measurementIndex, {
                      ...measurement,
                      verified: event.target.checked,
                    })}
                  />
                  Verified
                </label>
                <Button
                  variant="secondary"
                  className="px-2 py-1"
                  onClick={() => updateSize(sizeIndex, {
                    ...size,
                    measurements: size.measurements.filter((_, index) => index !== measurementIndex),
                  })}
                  aria-label={`Hapus ukuran ${measurement.type}`}
                >
                  ×
                </Button>
                {measurement.verified && (
                  <input
                    aria-label={`Sumber verifikasi ${measurement.type}`}
                    value={measurement.verificationSource ?? ''}
                    onChange={(event) => updateMeasurement(sizeIndex, measurementIndex, {
                      ...measurement,
                      verificationSource: event.target.value,
                    })}
                    placeholder="Sumber / tanggal pemeriksaan"
                    className={`${inputClass} sm:col-span-5`}
                  />
                )}
                <input
                  aria-label={`Catatan ukuran ${measurement.type}`}
                  value={measurement.notes ?? ''}
                  onChange={(event) => updateMeasurement(sizeIndex, measurementIndex, {
                    ...measurement,
                    notes: event.target.value,
                  })}
                  placeholder="Catatan metode / bahan"
                  className={`${inputClass} sm:col-span-5`}
                />
                <input
                  aria-label={`Sumber ukuran ${measurement.type}`}
                  value={measurement.source}
                  onChange={(event) => updateMeasurement(sizeIndex, measurementIndex, {
                    ...measurement,
                    source: event.target.value,
                  })}
                  placeholder="Sumber data"
                  className={`${inputClass} sm:col-span-3`}
                />
                <label className="sr-only" htmlFor={`${sizeIndex}-${measurementIndex}-basis`}>Dasar ukuran</label>
                <select
                  id={`${sizeIndex}-${measurementIndex}-basis`}
                  value={measurement.basis}
                  onChange={(event) => updateMeasurement(sizeIndex, measurementIndex, {
                    ...measurement,
                    basis: event.target.value as FitMeasurement['basis'],
                  })}
                  className={`${inputClass} sm:col-span-2`}
                >
                  <option value="garment">Ukuran pakaian</option>
                  <option value="body-fit-range">Rentang tubuh pemakai</option>
                </select>
              </div>
            ))}
            <Button
              variant="secondary"
              className="px-2.5 py-1.5"
              onClick={() => updateSize(sizeIndex, {
                ...size,
                measurements: [
                  ...size.measurements,
                  makeFitMeasurement(
                    'bust', 1, 1, '', false, '', 'Diperbarui admin',
                  ),
                ],
              })}
            >
              + Tambah dimensi
            </Button>
          </div>
        </section>
      ))}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
        <Button variant="secondary" onClick={() => setProduct((current) => ({
          ...current,
          sizes: [...current.sizes, { sizeLabel: '', measurements: [] }],
        }))}>
          + Tambah ukuran
        </Button>
        <Button disabled={busy || product.sizes.length === 0} onClick={save}>
          {busy ? 'Menyimpan…' : 'Simpan data ukuran'}
        </Button>
        {message && <span role="status" className="text-xs text-muted">{message}</span>}
      </div>
    </div>
  );
}
