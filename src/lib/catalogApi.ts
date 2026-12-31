import { supabase, isSupabaseConfigured } from './supabase';
import { mapVariantImagesByVariantId } from './productImages';
import {
  getProductAvailability,
  getVariantAvailability,
  getVariantStock,
  getVerifiedStock,
  type InventoryRow,
} from './inventory';
import {
  LOOKBOOK_ITEMS,
  PRODUCTS,
  type CategoryItem,
  type InfoModalKey,
  type LookbookItem,
  type Product,
} from '../data/catalog';
import { mapLiveFitProduct } from '../fit/productFitData';

type CategoryRow = {
  slug: string;
  name: string;
  sort_order: number;
  is_active: boolean;
};

type VariantRow = {
  id: string;
  color_name: string;
  size_name: string;
  sort_order: number;
  is_active: boolean;
  price_override_idr: number | string | null;
};

type ImageRow = {
  variant_id: string | null;
  storage_key: string;
  alt_text: string;
  sort_order: number;
  is_primary: boolean;
};

type ProductRow = {
  slug: string;
  name: string;
  description: string | null;
  short_description: string | null;
  base_price_idr: number | string;
  status: string;
  is_featured: boolean;
  is_new: boolean;
  measurement_spec: {
    deets?: string;
    measurements?: Record<string, string>;
    size_table?: { head: string; rows: string[] };
    swatch_colors?: Record<string, string>;
  } | null;
  category: { slug: string; name: string } | null;
  product_variants: VariantRow[];
  product_images: ImageRow[];
  product_fit_assistant?: unknown;
};

type ContentBlockRow = {
  key: string;
  title: string;
  body: string;
  is_published: boolean;
};

export interface CatalogData {
  products: Product[];
  infoContent: Record<InfoModalKey, { title: string; paragraphs: string[] }>;
  /** True only when the public inventory query completed successfully. */
  inventoryVerified: boolean;
}

const CATEGORY_LABEL: Record<string, Product['category']> = {
  tops: 'Tops',
  outerwear: 'Outerwear',
  bottoms: 'Bottoms',
};

function normalizeCategory(slug?: string | null, name?: string | null): Product['category'] {
  const key = (slug ?? '').toLowerCase();
  if (CATEGORY_LABEL[key]) return CATEGORY_LABEL[key];
  const byName = (name ?? '').toLowerCase();
  if (byName === 'tops') return 'Tops';
  if (byName === 'outerwear') return 'Outerwear';
  if (byName === 'bottoms') return 'Bottoms';
  return 'Tops';
}

function uniqOrdered(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const key = v.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

function nonNegativeInteger(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function mapInventoryRows(rows: ReadonlyArray<Record<string, unknown>>): InventoryRow[] {
  return rows.flatMap((row) => {
    const variantId = String(row.variant_id ?? '').trim();
    const rawOnHand = row.quantity_on_hand;
    const rawReserved = row.quantity_reserved;
    const onHand = nonNegativeInteger(rawOnHand);
    const reserved = nonNegativeInteger(rawReserved);
    if (!variantId || onHand === null || reserved === null) return [];
    return [{ variant_id: variantId, quantity_on_hand: onHand, quantity_reserved: reserved }];
  });
}

const IMAGE_PATH_REWRITES: Record<string, string> = {
  '/images/variants/camelia-porcelain.jpg':
    '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Porcelain.webp',
  '/images/variants/camelia-dusty-pink.jpg':
    '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Dusty%20Pink.webp',
  '/images/variants/camelia-espresso.jpg':
    '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Espresso.webp',
  '/images/variants/dahlia-oat.jpg':
    '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Oat.webp',
  '/images/variants/dahlia-cream.jpg':
    '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Cream.webp',
  '/images/variants/dahlia-dark-brown.jpg':
    '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Dark%20Brown.webp',
  '/images/variants/dahlia-brown.jpg':
    '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Brown.webp',
  '/images/ivyivory.png': '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Ivory.webp',
  '/images/ivybeige.png': '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Beige.webp',
  '/images/variants/ivy-mahogany.jpg':
    '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Brown.webp',
  '/images/ivyblack.png': '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Black.webp',
  '/images/variants/kenanga-sage-green.jpg':
    '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Sage.webp',
  '/images/variants/kenanga-soft-pink.jpg':
    '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Soft%20Pink.webp',
  '/images/variants/kenanga-rose-pink.jpg':
    '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Rose%20Pink.webp',
  '/images/variants/kenanga-ivory.jpg':
    '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Ivory.webp',
  '/images/variants/mariposa-olive.jpg':
    '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Olive.webp',
  '/images/variants/mariposa-nude.jpg':
    '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Nude.webp',
  '/images/variants/mariposa-black.jpg':
    '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Hitam.webp',
  '/images/locapola-petal-mahogany.jpg':
    '/images/variants/Petal%20Blouse/Petal%20Blouse-%20Mahogany.webp',
  '/images/petaloat.png': '/images/variants/Petal%20Blouse/Petal%20Blouse-Oat.webp',
  '/images/petalblack.png': '/images/variants/Petal%20Blouse/Petal%20Blouse-Hitam.webp',
  '/images/polkawhiteblack.png':
    '/images/variants/Polka%20Jacket/Polka%20Jacket-White%20Black.webp',
  '/images/polkaoat.png': '/images/variants/Polka%20Jacket/Polka%20Jacket-Oat.webp',
  '/images/polkahazelnut.png': '/images/variants/Polka%20Jacket/Polka%20Jacket-Hazelnut.webp',
  '/images/violatopbluestripe.png':
    '/images/variants/Viola%20Top/Viola%20Top-Blue%20Stripe.webp',
  '/images/violatopivory.png': '/images/variants/Viola%20Top/Viola%20Top-Ivory.webp',
  '/images/variants/poppy-butter-cream.jpg':
    '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Butter%20Cream.webp',
  '/images/variants/poppy-polka-white.jpg':
    '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Polka%20White.webp',
  '/images/variants/poppy-gingham-pinkbrown.jpg':
    '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Gingham%20Pinkbrown.webp',
  '/images/variants/poppy-oat.jpg': '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Oat.webp',
  '/images/variants/poppy-mahogany.jpg':
    '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Mahogany.webp',
  '/images/variants/poppy-soft-yellow-floral.jpg':
    '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-New%20Floral.webp',
  '/images/variants/poppy-floral-blue.jpg':
    '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Floral%20Blue.webp',
  '/images/variants/poppy-polka-brown.jpg':
    '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Polka%20Brown.webp',
  '/images/asterblousemahogany.png':
    '/images/variants/Aster%20Blouse/Aster%20Blouse-Mahogany.webp',
  '/images/asterblousebrokenwhite.png':
    '/images/variants/Aster%20Blouse/Aster%20Blouse-Broken%20White.webp',
  '/images/asterblousebabypink.png':
    '/images/variants/Aster%20Blouse/Aster%20Blouse-Baby%20Pink.webp',
  '/images/asterblousebutter.png': '/images/variants/Aster%20Blouse/Aster%20Blouse-Butter.webp',
  '/images/asterblousesoftblue.png':
    '/images/variants/Aster%20Blouse/Aster%20Blouse-Soft%20Blue.webp',
  '/images/leodyoneset.png': '/images/variants/Leody%20Oneset/Leody%20Oneset.webp',
  '/images/variants/balloon-ivory.jpg':
    '/images/variants/Balloon%20Pants/Balloon%20Pants-Ivory.webp',
  '/images/variants/balloon-mahogany.jpg':
    '/images/variants/Balloon%20Pants/Balloon%20Pants-Mahogany.webp',
  '/images/variants/balloon-black.jpg':
    '/images/variants/Balloon%20Pants/Balloon%20Pants-Hitam.webp',
  '/images/variants/balloon-beige.jpg':
    '/images/variants/Balloon%20Pants/Balloon%20Pants-Beige.webp',
};

export function mapProduct(
  row: ProductRow,
  inventoryRows: ReadonlyArray<InventoryRow>,
  inventoryVerified: boolean,
): Product | null {
  const basePrice = nonNegativeInteger(row.base_price_idr);
  if (basePrice === null) return null;
  const variants = [...(row.product_variants ?? [])]
    .filter((variant) => variant.is_active)
    .filter((variant) => {
      if (row.slug !== 'viola-top') return true;
      const color = variant.color_name.trim().toLowerCase();
      return color !== 'plaid brown' && color !== 'denim';
    })
    .sort((a, b) => a.sort_order - b.sort_order)
    .flatMap((variant) => {
      const hasOverride = variant.price_override_idr != null;
      const price = nonNegativeInteger(hasOverride ? variant.price_override_idr : basePrice);
      if (price === null) return [];
      return [{ ...variant, price_override_idr: hasOverride ? price : null }];
    });
  const images = [...(row.product_images ?? [])]
    .filter((img) => Boolean(img.storage_key?.trim()))
    .map((img) => ({
      ...img,
      storage_key: IMAGE_PATH_REWRITES[img.storage_key] ?? img.storage_key,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
  const imageAlts: Record<string, string> = {};
  for (const image of images) {
    const alt = image.alt_text?.trim();
    if (alt) imageAlts[image.storage_key] = alt;
  }
  const spec = row.measurement_spec ?? {};
  const colorNames = uniqOrdered(
    variants
      .map((v) => v.color_name)
      .filter((color) => color.trim().toLowerCase() !== 'default')
  );
  const variantImages = mapVariantImagesByVariantId(variants, images, colorNames);
  const firstMappedColor = colorNames.find((color) => variantImages[color]);
  const primaryVariantImage = firstMappedColor ? variantImages[firstMappedColor] : undefined;
  const primary =
    images.find((img) => img.is_primary) ??
    (primaryVariantImage
      ? images.find((img) => img.storage_key === primaryVariantImage)
      : undefined) ??
    images[0];
  // A generic secondary image is not a reliable back view when colors are present.
  const secondary =
    colorNames.length === 0
      ? images.find((img) => !img.is_primary && img.variant_id === null)
      : undefined;
  const variantOptions = variants.map((variant) => {
    const stock = inventoryVerified ? getVariantStock(variant.id, inventoryRows) : undefined;
    return {
      id: variant.id,
      color: variant.color_name,
      size: variant.size_name,
      price: variant.price_override_idr ?? basePrice,
      availability: inventoryVerified
        ? getVariantAvailability(variant.id, inventoryRows)
        : 'unknown',
      ...(stock === undefined ? {} : { stock }),
    };
  });

  const localProduct = PRODUCTS.find((item) => item.id === row.slug);
  if (row.slug === 'dahlia-oneset' && localProduct) {
    for (const src of localProduct.images) {
      if (images.some((img) => img.storage_key === src)) continue;
      const fileLabel = decodeURIComponent(src.split('/').pop() ?? '')
        .replace(/^Dahlia Oneset-/, '')
        .replace(/\.webp$/i, '');
      images.push({
        variant_id: null,
        storage_key: src,
        alt_text: `${localProduct.name} - ${fileLabel}`,
        sort_order: images.length,
        is_primary: false,
      });
    }
  }
  if (row.slug === 'mariposa-oneset' && localProduct) {
    for (const src of localProduct.images) {
      if (images.some((img) => img.storage_key === src)) continue;
      const fileLabel = decodeURIComponent(src.split('/').pop() ?? '')
        .replace(/^Mariposa Oneset-/, '')
        .replace(/\.webp$/i, '');
      images.push({
        variant_id: null,
        storage_key: src,
        alt_text: `${localProduct.name} - ${fileLabel}`,
        sort_order: images.length,
        is_primary: false,
      });
    }
  }
  if (row.slug === 'aster-blouse' && localProduct) {
    for (const src of localProduct.images) {
      if (images.some((img) => img.storage_key === src)) continue;
      const fileLabel = decodeURIComponent(src.split('/').pop() ?? '')
        .replace(/^Aster Blouse-/, '')
        .replace(/\.webp$/i, '');
      images.push({
        variant_id: null,
        storage_key: src,
        alt_text: `${localProduct.name} - ${fileLabel}`,
        sort_order: images.length,
        is_primary: false,
      });
    }
  }
  const dbDescription = row.description?.trim() ?? '';

  return {
    id: row.slug,
    name: row.name,
    category: normalizeCategory(row.category?.slug, row.category?.name),
    price: basePrice,
    featured: Boolean(row.is_featured),
    newArrival: Boolean(row.is_new),
    images: images.map((img) => img.storage_key),
    img: primary?.storage_key ?? '',
    imgBack: secondary?.storage_key ?? '',
    variantImages: Object.keys(variantImages).length ? variantImages : undefined,
    variants: colorNames,
    swatchColors: spec.swatch_colors ?? {},
    sizes: uniqOrdered(variants.map((v) => v.size_name)),
    measurements: spec.measurements ?? {},
    sizeTable: spec.size_table ?? { head: '', rows: [] },
    deets: spec.deets ?? row.short_description ?? localProduct?.deets ?? '',
    description:
      dbDescription.length >= 80
        ? dbDescription
        : localProduct?.description || dbDescription || localProduct?.deets || '',
    availability: inventoryVerified
      ? getProductAvailability(variants, inventoryRows)
      : 'unknown',
    stock: inventoryVerified ? getVerifiedStock(variants, inventoryRows) : undefined,
    imageAlts,
    hasPriceOverrides: variants.some((variant) => variant.price_override_idr != null),
    variantOptions,
    fitProduct: mapLiveFitProduct(row.slug, row.category?.slug ?? row.category?.name ?? normalizeCategory(row.category?.slug, row.category?.name), row.product_fit_assistant),
  };
}

const EMPTY_INFO: Record<InfoModalKey, { title: string; paragraphs: string[] }> = {
  size: { title: 'Panduan Ukuran', paragraphs: ['Informasi ukuran belum tersedia.'] },
  shipping: { title: 'Informasi Pengiriman', paragraphs: ['Informasi pengiriman belum tersedia.'] },
  returns: { title: 'Penukaran & Pengembalian', paragraphs: ['Informasi penukaran belum tersedia.'] },
  faq: { title: 'Pertanyaan yang Sering Diajukan', paragraphs: ['Informasi belum tersedia.'] },
  privacy: { title: 'Kebijakan Privasi', paragraphs: ['Informasi belum tersedia.'] },
  terms: { title: 'Syarat & Ketentuan', paragraphs: ['Informasi belum tersedia.'] },
  support: { title: 'Layanan Pelanggan', paragraphs: ['Informasi belum tersedia.'] },
};

function mapInfoContent(rows: ContentBlockRow[]): Record<InfoModalKey, { title: string; paragraphs: string[] }> {
  const out = { ...EMPTY_INFO };
  for (const row of rows) {
    if (!row.is_published) continue;
    const key = row.key.replace(/^info\./, '') as InfoModalKey;
    if (!(key in out)) continue;
    const paragraphs = row.body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    out[key] = {
      title: row.title,
      paragraphs: paragraphs.length > 0 ? paragraphs : [row.body],
    };
  }
  return out;
}

export async function fetchCatalogData(): Promise<CatalogData> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY di file .env.'
    );
  }

  const [productsRes, contentRes, inventoryRes] = await Promise.all([
    supabase
      .from('products')
      .select(
        'slug,name,description,short_description,base_price_idr,status,is_featured,is_new,measurement_spec,category:categories(slug,name),product_variants(id,color_name,size_name,sort_order,is_active,price_override_idr),product_images(variant_id,storage_key,alt_text,sort_order,is_primary),product_fit_assistant(category,enabled,sizes)'
      )
      .eq('status', 'published'),
    supabase
      .from('content_blocks')
      .select('key,title,body,is_published')
      .like('key', 'info.%')
      .eq('is_published', true),
    supabase
      .from('inventory')
      .select('variant_id,quantity_on_hand,quantity_reserved'),
  ]);

  if (productsRes.error) throw productsRes.error;
  if (contentRes.error) throw contentRes.error;

  // Inventory is optional for rendering. If RLS or a network error prevents
  // reading it, keep the catalog usable but never invent an availability value.
  const inventoryVerified = !inventoryRes.error;
  if (inventoryRes.error) {
    console.warn('Inventory tidak dapat dibaca; availability akan ditandai unknown.', inventoryRes.error);
  }
  const inventoryRows = mapInventoryRows((inventoryRes.data ?? []) as Array<Record<string, unknown>>);

  const products = ((productsRes.data ?? []) as unknown as ProductRow[])
    .map((row) => mapProduct(row, inventoryRows, inventoryVerified))
    .filter((product): product is Product => product !== null)
    .sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      if (a.newArrival !== b.newArrival) return a.newArrival ? -1 : 1;
      return a.name.localeCompare(b.name, 'id');
    });

  return {
    products,
    infoContent: mapInfoContent((contentRes.data ?? []) as ContentBlockRow[]),
    inventoryVerified,
  };
}

/** Lookbook is a curated editorial section; keep the photos whose product exists in the live catalog. */
export function buildLookbookItems(products: Product[]): LookbookItem[] {
  const has = new Set(products.map((p) => p.id));
  return LOOKBOOK_ITEMS.filter((item) => has.has(item.productId));
}

/** Category cards keep their curated marketing images/copy. */
export const CATEGORY_CARDS: CategoryItem[] = [
  { id: 'Tops', num: '01', title: 'TOPS', img: '/images/locapola-category-tops.jpg', alt: 'Model Locapola kategori Tops' },
  { id: 'Outerwear', num: '02', title: 'OUTERWEAR', img: '/images/locapola-category-outerwear.jpg', alt: 'Model Locapola kategori Outerwear' },
  { id: 'Bottoms', num: '03', title: 'BOTTOMS', img: '/images/locapola-category-bottoms.jpg', alt: 'Model Locapola kategori Bottoms' },
];
