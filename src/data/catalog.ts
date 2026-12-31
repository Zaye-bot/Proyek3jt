import type { ProductAvailability } from '../lib/inventory';
import type { FitProduct } from '../fit/recommendation';

export type CategoryFilter = 'All' | 'Tops' | 'Outerwear' | 'Bottoms';
export type SortMode = 'featured' | 'price-asc' | 'price-desc' | 'newest';
export type InfoModalKey = 'size' | 'shipping' | 'returns' | 'faq' | 'privacy' | 'terms' | 'support';

export interface CategoryItem {
  id: Exclude<CategoryFilter, 'All'>;
  num: string;
  title: string;
  img: string;
  alt: string;
}

export interface ProductSizeTable {
  head: string;
  rows: string[];
}

export interface Product {
  id: string;
  name: string;
  category: Exclude<CategoryFilter, 'All'>;
  price: number;
  featured: boolean;
  newArrival: boolean;
  images: string[];
  img: string;
  imgBack: string;
  variantImages?: Record<string, string>;
  variantBackImages?: Record<string, string>;
  originalPrice?: number;
  discountPercent?: number;
  promoEndsAt?: string;
  variants: string[];
  swatchColors: Record<string, string>;
  sizes: string[];
  measurements: Record<string, string>;
  sizeTable: ProductSizeTable;
  deets: string;
  description: string;
  /** Live inventory is unknown for the local fallback catalog. */
  availability?: ProductAvailability;
  /** Available stock quantity when inventory is verified. */
  stock?: number;
  /** Customer rating (0-5) for display. */
  rating?: number;
  reviewCount?: number;
  /** Preserve owner-provided image alt text when it is available. */
  imageAlts?: Record<string, string>;
  /** Do not emit a single Offer when variant prices need separate offers. */
  hasPriceOverrides?: boolean;
  /** Exact active color/size rows when supplied by the live catalog. */
  variantOptions?: ProductVariantOption[];
  /** Live Fit Assistant data when available; null marks no live row. */
  fitProduct?: FitProduct | null;
}

export interface LookbookItem {
  src: string;
  cap: string;
  productId: string;
}

export interface ProductVariantOption {
  id: string;
  color: string;
  size: string;
  price: number;
  availability: ProductAvailability;
  stock?: number;
}

function variantLabel(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Resolve the exact live color/size row. An omitted color is only safe for a
 * Default row or a product with one active color; otherwise it stays ambiguous.
 */
export function findProductVariant(
  product: Pick<Product, 'variantOptions'>,
  size: string,
  variant = '',
  variantId?: string,
): ProductVariantOption | undefined {
  const options = product.variantOptions ?? [];
  const colors = new Set(options.map((option) => variantLabel(option.color)));
  return options.find((option) => {
    const colorMatches = variant
      ? variantLabel(option.color) === variantLabel(variant)
      : variantId
        ? true
        : variantLabel(option.color) === 'default' || colors.size === 1;
    const idMatches = !variantId || option.id === variantId;
    return idMatches && colorMatches && variantLabel(option.size) === variantLabel(size);
  });
}

export interface CartItem {
  id: string;
  name: string;
  price: number;
  img: string;
  size: string;
  variant: string;
  /** Exact live catalog row; legacy saved cart items may not have one. */
  variantId?: string;
  qty: number;
  /** UI-only checkout selection; never treated as backend order data. */
  selected?: boolean;
}

export const BRAND_ASSETS = {
  logo: '/images/locapola-mark.png',
  wordmark: '/images/locapola-logo.svg',
  heroBase: '/images/locapola-hero.jpg',
  heroCollage: [
    {
      src: '/images/locapola-collage-petal.jpg',
      alt: 'Tampilan penuh busana LOCAPOLA',
    },
    {
      src: '/images/locapola-polka-alt.jpg',
      alt: 'Detail kancing pakaian LOCAPOLA',
    },
    {
      src: '/images/locapola-aster-alt.jpg',
      alt: 'Gaya blus lipit LOCAPOLA',
    },
    {
      src: '/images/violatopdenim.png',
      alt: 'LOCAPOLA Viola Top',
    },
  ],
  campaign: '/images/locapola-campaign.jpg',
};

export const WHATSAPP_CONTACT = {
  href: 'https://wa.me/message/KQJBBWLPZZYAM1',
  number: '+62 813-5219-094',
  icon: '/icons/social/whatsapp.svg',
} as const;

export type SocialLinkId = 'shopee-my' | 'shopee-sg' | 'tiktok-shop' | 'whatsapp';

export interface SocialLink {
  id: SocialLinkId;
  label: string;
  href: string;
  icon: string;
  detail?: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'shopee-my',
    label: 'Shopee Malaysia',
    href: 'https://shopee.com.my/locapolaa6.my',
    icon: '/icons/social/shopee.svg',
  },
  {
    id: 'shopee-sg',
    label: 'Shopee Singapore',
    href: 'https://shopee.sg/locapola4j.sg',
    icon: '/icons/social/shopee.svg',
  },
  {
    id: 'tiktok-shop',
    label: 'TikTok Shop',
    href: 'https://www.tiktok.com/@locapola.id?_t=8hcsoxo3tmz&_r=1',
    icon: '/icons/social/tiktok.svg',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    href: WHATSAPP_CONTACT.href,
    icon: WHATSAPP_CONTACT.icon,
    detail: WHATSAPP_CONTACT.number,
  },
];

export const PROMOTIONS = {
  bundle: {
    buy2Discount: 10000,
    buy3Discount: 20000,
  },
  paymentGateway: {
    provider: 'Komerce Payment',
    modeLabel: 'QRIS / Virtual Account via Supabase; fallback demo saat konfigurasi tidak tersedia',
  },
};

export const CATEGORIES: CategoryItem[] = [
  {
    id: 'Tops',
    num: '01',
    title: 'TOPS',
    img: '/images/locapola-category-tops.jpg',
    alt: 'Model Locapola kategori Tops',
  },
  {
    id: 'Outerwear',
    num: '02',
    title: 'OUTERWEAR',
    img: '/images/locapola-category-outerwear.jpg',
    alt: 'Model Locapola kategori Outerwear',
  },
  {
    id: 'Bottoms',
    num: '03',
    title: 'BOTTOMS',
    img: '/images/locapola-category-bottoms.jpg',
    alt: 'Model Locapola kategori Bottoms',
  },
];

export const PRODUCTS: Product[] = [
  {
    id: 'viola-top',
    name: 'Viola Top',
    category: 'Tops',
    price: 179000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Viola%20Top/Viola%20Top-Blue%20Stripe.webp',
      '/images/variants/Viola%20Top/Viola%20Top-Ivory.webp',
    ],
    img: '/images/variants/Viola%20Top/Viola%20Top-Blue%20Stripe.webp',
    imgBack: '',
    variantImages: {
      'Blue Stripe': '/images/variants/Viola%20Top/Viola%20Top-Blue%20Stripe.webp',
      Ivory: '/images/variants/Viola%20Top/Viola%20Top-Ivory.webp',
    },
    variants: ['Blue Stripe', 'Ivory'],
    swatchColors: {
      'Blue Stripe': '#95B2CF',
      Ivory: '#F7F2E7',
    },
    sizes: ['S/M', 'L/XL'],
    measurements: {
      'S/M': 'LD 100 cm · Panjang 60 cm',
      'L/XL': 'LD 110 cm · Panjang 60 cm',
    },
    sizeTable: {
      head: 'Size | Bust | Length',
      rows: ['S/M | 100 cm | 60 cm', 'L/XL | 110 cm | 60 cm'],
    },
    deets: 'Tersedia S/M & L/XL',
    description:
      'Viola Top\n\nBlouse dengan model peplum fitted yang memberikan siluet lebih ramping. Dilengkapi tali di bagian belakang yang bisa di-adjust sesuai bentuk badan, sehingga nyaman dipakai dan tetap terlihat rapi. Cocok untuk daily wear, kerja, hingga acara semi formal.\n\nSize S/M:\n- Lingkar dada: 100 cm\n- Panjang baju: 60 cm\n\nSize L/XL:\n- Lingkar dada: 110 cm\n- Panjang baju: 60 cm\n\nMaterial menurut warna:\n- Denim: soft jeans\n- Blue Stripe: cotton linen\n- Plaid Brown: cotton flannel\n- Ivory: soft jeans\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'aster-blouse',
    name: 'Aster Blouse',
    category: 'Tops',
    price: 150000,
    featured: true,
    newArrival: false,
    images: [
      '/images/variants/Aster%20Blouse/Aster%20Blouse-Mahogany.webp',
      '/images/variants/Aster%20Blouse/Aster%20Blouse-Broken%20White.webp',
      '/images/variants/Aster%20Blouse/Aster%20Blouse-Baby%20Pink.webp',
      '/images/variants/Aster%20Blouse/Aster%20Blouse-Butter.webp',
      '/images/variants/Aster%20Blouse/Aster%20Blouse-Soft%20Blue.webp',
      '/images/variants/Aster%20Blouse/Aster%20Blouse-Denim.webp',
      '/images/variants/Aster%20Blouse/Aster%20Blouse-Floral%20Pink.webp',
      '/images/variants/Aster%20Blouse/Aster%20Blouse-Hitam.webp',
    ],
    img: '/images/variants/Aster%20Blouse/Aster%20Blouse-Mahogany.webp',
    imgBack: '',
    variantImages: {
      Mahogany: '/images/variants/Aster%20Blouse/Aster%20Blouse-Mahogany.webp',
      'Broken White': '/images/variants/Aster%20Blouse/Aster%20Blouse-Broken%20White.webp',
      'Baby Pink': '/images/variants/Aster%20Blouse/Aster%20Blouse-Baby%20Pink.webp',
      Butter: '/images/variants/Aster%20Blouse/Aster%20Blouse-Butter.webp',
      'Soft Blue': '/images/variants/Aster%20Blouse/Aster%20Blouse-Soft%20Blue.webp',
    },
    variants: ['Mahogany', 'Broken White', 'Baby Pink', 'Butter', 'Soft Blue'],
    swatchColors: {
      Mahogany: '#643B46',
      'Broken White': '#F7F4EE',
      'Baby Pink': '#EBC2C6',
      Butter: '#F1E0A5',
      'Soft Blue': '#B7CBE0',
    },
    sizes: ['S-M', 'L-XL'],
    measurements: {
      'S-M': 'LD 102 cm · Ketiak 46 cm · Panjang 58 cm · Tangan 53 cm',
      'L-XL': 'LD 110 cm · Ketiak 50 cm · Panjang 63 cm · Tangan 53 cm',
    },
    sizeTable: {
      head: 'Size | Bust | Armhole | Length | Sleeve',
      rows: [
        'S-M | 102 cm | 46 cm | 58 cm | 53 cm',
        'L-XL | 110 cm | 50 cm | 63 cm | 53 cm',
      ],
    },
    deets: 'Tersedia S-M & L-XL',
    description:
      'Aster Blouse (Lengan Panjang)\n\nBlouse peplum/pleated dengan kerah mandarin dan potongan fitted bergaya basic minimalis. Nyaman dipakai untuk sehari-hari maupun ke kantor.\n\nUkuran S-M:\n- Lingkar dada: 102 cm\n- Lingkar ketiak: 46 cm\n- Panjang baju: 58 cm\n- Panjang tangan: 53 cm\n\nUkuran L-XL:\n- Lingkar dada: 110 cm\n- Lingkar ketiak: 50 cm\n- Panjang baju: 63 cm\n- Panjang tangan: 53 cm\n\nMaterial: katun poplin & katun denim (khusus denim).\nKarakteristik: breathable, menyerap keringat, lembut, dan nyaman dipakai untuk sehari-hari.\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'polka-jacket',
    name: 'Polka Jacket',
    category: 'Outerwear',
    price: 189000,
    featured: true,
    newArrival: true,
    images: [
      '/images/polkadarkchoco.png',
      '/images/variants/Polka%20Jacket/Polka%20Jacket-White%20Black.webp',
      '/images/variants/Polka%20Jacket/Polka%20Jacket-Oat.webp',
      '/images/variants/Polka%20Jacket/Polka%20Jacket-Hazelnut.webp',
    ],
    img: '/images/polkadarkchoco.png',
    imgBack: '',
    variantImages: {
      'dark choco': '/images/polkadarkchoco.png',
      'white-black': '/images/variants/Polka%20Jacket/Polka%20Jacket-White%20Black.webp',
      oat: '/images/variants/Polka%20Jacket/Polka%20Jacket-Oat.webp',
      hazelnut: '/images/variants/Polka%20Jacket/Polka%20Jacket-Hazelnut.webp',
    },
    variants: ['dark choco', 'white-black', 'oat', 'hazelnut'],
    swatchColors: {
      'dark choco': '#3B2A1E',
      'white-black': '#F7F4EE',
      oat: '#E3D9C8',
      hazelnut: '#A0522D',
    },
    sizes: ['One Size'],
    measurements: { 'One Size': 'LD 100 cm · Panjang 50 cm' },
    sizeTable: {
      head: 'Ukuran | Bust | Length',
      rows: ['One Size | 100 cm | 50 cm'],
    },
    deets: 'One Size · LD 100 cm',
    description:
      'Polka Jacket\n\nOuterwear cropped high neck dengan motif polkadot. Cocok dipakai sebagai jaket casual untuk aktivitas harian hingga acara formal, mudah dipadukan dengan atasan maupun tunik.\n\nUkuran One Size:\n- Lingkar dada: 100 cm\n- Panjang baju: 50 cm\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'petal-blouse',
    name: 'Petal Blouse',
    category: 'Tops',
    price: 175000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Petal%20Blouse/Petal%20Blouse-%20Mahogany.webp',
      '/images/variants/Petal%20Blouse/Petal%20Blouse-Oat.webp',
      '/images/variants/Petal%20Blouse/Petal%20Blouse-Hitam.webp',
    ],
    img: '/images/variants/Petal%20Blouse/Petal%20Blouse-%20Mahogany.webp',
    imgBack: '',
    variantImages: {
      Mahogany: '/images/variants/Petal%20Blouse/Petal%20Blouse-%20Mahogany.webp',
      Oat: '/images/variants/Petal%20Blouse/Petal%20Blouse-Oat.webp',
      Black: '/images/variants/Petal%20Blouse/Petal%20Blouse-Hitam.webp',
    },
    variants: ['Mahogany', 'Black', 'Oat'],
    swatchColors: { Mahogany: '#643B46', Black: '#1A1918', Oat: '#E3D9C8' },
    sizes: ['One Size'],
    measurements: { 'One Size': 'LD 100 cm · Panjang 60 cm' },
    sizeTable: {
      head: 'Ukuran | Bust | Length',
      rows: ['One Size | 100 cm | 60 cm'],
    },
    deets: 'Tali samping dapat disesuaikan',
    description:
      'Petal Blouse\n\nAtasan tali fitted asimetris dari linen dengan tali samping yang dapat disesuaikan mengikuti bentuk tubuh. Cocok sebagai summer top untuk acara santai maupun sehari-hari.\n\nUkuran One Size:\n- Lingkar dada: 100 cm\n- Panjang baju: 60 cm\n\nMaterial: linen.\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'ivy-pleats-pants',
    name: 'Ivy Pleats Pants',
    category: 'Bottoms',
    price: 199000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Ivory.webp',
      '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Beige.webp',
      '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Brown.webp',
      '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Black.webp',
    ],
    img: '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Ivory.webp',
    imgBack: '',
    variantImages: {
      Ivory: '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Ivory.webp',
      Beige: '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Beige.webp',
      Mahogany: '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Brown.webp',
      Black: '/images/variants/Ivy%20Pleats%20Pants/Ivy%20Pleats%20Pants-Black.webp',
    },
    variants: ['Ivory', 'Beige', 'Mahogany', 'Black'],
    swatchColors: {
      Ivory: '#F7F2E7',
      Beige: '#DFD2C0',
      Mahogany: '#643B46',
      Black: '#1A1918',
    },
    sizes: ['S/M', 'L/XL'],
    measurements: {
      'S/M': 'Pinggang 66–72 cm · Pinggul 94 cm · Panjang 100 cm',
      'L/XL': 'Pinggang 70–85 cm · Pinggul 100 cm · Panjang 100 cm',
    },
    sizeTable: {
      head: 'Size | Waist | Hips | Length',
      rows: [
        'S/M | 66–72 cm | 94 cm | 100 cm',
        'L/XL | 70–85 cm | 100 cm | 100 cm',
      ],
    },
    deets: 'Tersedia S/M & L/XL',
    description:
      'Ivy Pleats Pants\n\nCelana dengan lipit depan yang menambah volume rapi pada siluet. Nyaman dipadukan dengan blouse, atasan, maupun outerwear.\n\nUkuran S/M:\n- Lingkar pinggang: 66–72 cm\n- Lingkar pinggul: 94 cm\n- Panjang celana: 100 cm\n\nUkuran L/XL:\n- Lingkar pinggang: 70–85 cm\n- Lingkar pinggul: 100 cm\n- Panjang celana: 100 cm\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'mariposa-oneset',
    name: 'Mariposa Oneset',
    category: 'Tops',
    price: 395000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Olive.webp',
      '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Nude.webp',
      '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Hitam.webp',
      '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Burgundy.webp',
    ],
    img: '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Olive.webp',
    imgBack: '',
    variantImages: {
      olive: '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Olive.webp',
      nude: '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Nude.webp',
      black: '/images/variants/Mariposa%20Oneset/Mariposa%20Oneset-Hitam.webp',
    },
    variants: ['olive', 'nude', 'black'],
    swatchColors: { olive: '#7A7A5A', nude: '#D4C4B0', black: '#1A1918' },
    sizes: ['S/M', 'L/XL'],
    measurements: {
      'S/M': 'Bust fit to 115 cm · Panjang 55–85 cm · Lengan 51 cm',
      'L/XL': 'Bust fit to 115 cm · Panjang 55–85 cm · Lengan 51 cm',
    },
    sizeTable: {
      head: 'Size | Bust | Length | Sleeve',
      rows: ['S/M | fit to 115 cm | 55–85 cm | 51 cm', 'L/XL | fit to 115 cm | 55–85 cm | 51 cm'],
    },
    deets: 'Top + Pants · Pinggang 60–85 cm · Panjang 95 cm',
    description:
      'Mariposa Oneset\n\nSatu set atasan batwing dan celana dengan motif emboss kupu-kupu. Bahan jatuh, tebal tidak menerawang meskipun warna cerah, karakteristik lembut dan dingin. Sangat nyaman dipakai di hari raya.\n\nAtasan:\n- Lingkar dada: fit to 115 cm\n- Panjang: 55–85 cm\n- Panjang tangan: 51 cm\n- Lingkar ketiak: 50 cm\n\nCelana:\n- Lingkar pinggang: 60–85 cm (karet pinggang belakang)\n- Pinggul: 100 cm\n- Panjang: 95 cm\n\nMaterial: satin silk jacquard.\n*Toleransi ukuran 2-3 cm*\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'leody-oneset',
    name: 'Leody Oneset',
    category: 'Tops',
    price: 399000,
    featured: true,
    newArrival: true,
    images: ['/images/variants/Leody%20Oneset/Leody%20Oneset.webp'],
    img: '/images/variants/Leody%20Oneset/Leody%20Oneset.webp',
    imgBack: '',
    variants: [],
    swatchColors: {},
    sizes: ['S/M', 'L/XL'],
    measurements: {
      'S/M': 'Bust 100 cm · Panjang 55–85 cm · Lengan 51 cm',
      'L/XL': 'Bust 110 cm · Panjang 55–85 cm · Lengan 51 cm',
    },
    sizeTable: {
      head: 'Size | Bust | Length | Sleeve',
      rows: ['S/M | 100 cm | 55–85 cm | 51 cm', 'L/XL | 110 cm | 55–85 cm | 51 cm'],
    },
    deets: 'Top + Skirt · Pinggang 60–85 cm · Panjang 95 cm',
    description:
      'Leody Oneset\n\nSet atasan dan rok dalam satu paket untuk tampilan serasi tanpa perlu repot memadukan. Nyaman dipakai untuk acara santai maupun semi formal.\n\nAtasan:\n- Lingkar dada S/M: 100 cm\n- Lingkar dada L/XL: 110 cm\n- Panjang: 55–85 cm\n- Panjang tangan: 51 cm\n- Lingkar ketiak: 50 cm\n\nRok:\n- Lingkar pinggang: 60–85 cm\n- Panjang: 95 cm\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'kenanga-tunik',
    name: 'Kenanga Tunik',
    category: 'Tops',
    price: 285000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Sage.webp',
      '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Soft%20Pink.webp',
      '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Rose%20Pink.webp',
      '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Ivory.webp',
    ],
    img: '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Sage.webp',
    imgBack: '',
    variantImages: {
      'Sage Green': '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Sage.webp',
      'Soft Pink': '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Soft%20Pink.webp',
      'Rose Pink': '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Rose%20Pink.webp',
      Ivory: '/images/variants/Kenanga%20Tunik/Kenanga%20Tunik-Ivory.webp',
    },
    variants: ['Sage Green', 'Soft Pink', 'Rose Pink', 'Ivory'],
    swatchColors: {
      'Sage Green': '#9CAF9C',
      'Soft Pink': '#EBC2C6',
      'Rose Pink': '#C77E89',
      Ivory: '#F7F2E7',
    },
    sizes: ['S/M', 'L/XL'],
    measurements: {
      'S/M': 'Bust 100 cm · Panjang 55–85 cm · Lengan 51 cm',
      'L/XL': 'Bust 110 cm · Panjang 55–85 cm · Lengan 51 cm',
    },
    sizeTable: {
      head: 'Size | Bust | Length | Sleeve',
      rows: ['S/M | 100 cm | 55–85 cm | 51 cm', 'L/XL | 110 cm | 55–85 cm | 51 cm'],
    },
    deets: 'Tersedia S/M & L/XL',
    description:
      'Kenanga Tunik\n\nTunik dengan bordir bunga premium untuk tampilan kondangan dan Lebaran. Potongan nyaman untuk aktivitas sehari-hari maupun acara spesial.\n\nUkuran S/M:\n- Lingkar dada: 100 cm\n- Panjang: 55–85 cm\n- Panjang tangan: 51 cm\n- Lingkar ketiak: 50 cm\n\nUkuran L/XL:\n- Lingkar dada: 110 cm\n- Panjang: 55–85 cm\n- Panjang tangan: 51 cm\n- Lingkar ketiak: 50 cm\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'poppy-smock-top',
    name: 'Poppy Smock Top',
    category: 'Tops',
    price: 175000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Butter%20Cream.webp',
      '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Polka%20White.webp',
      '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Gingham%20Pinkbrown.webp',
      '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Oat.webp',
      '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Mahogany.webp',
      '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-New%20Floral.webp',
      '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Floral%20Blue.webp',
      '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Polka%20Brown.webp',
    ],
    img: '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Butter%20Cream.webp',
    imgBack: '',
    variantImages: {
      'Butter cream': '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Butter%20Cream.webp',
      'Polka white': '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Polka%20White.webp',
      'Gingham pinkbrown': '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Gingham%20Pinkbrown.webp',
      Oat: '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Oat.webp',
      Mahogany: '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Mahogany.webp',
      'Soft yellow (floral)': '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-New%20Floral.webp',
      'Floral blue': '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Floral%20Blue.webp',
      'Polka brown': '/images/variants/Poppy%20Smock%20Top/Poppy%20Smock%20Top-Polka%20Brown.webp',
    },
    variants: [
      'Butter cream',
      'Polka white',
      'Gingham pinkbrown',
      'Oat',
      'Mahogany',
      'Soft yellow (floral)',
      'Floral blue',
      'Polka brown',
    ],
    swatchColors: {
      'Butter cream': '#FEEBA8',
      'Polka white': '#FDFDFD',
      'Gingham pinkbrown': '#AF8B80',
      Oat: '#E3DAC5',
      Mahogany: '#603A46',
      'Soft yellow (floral)': '#C5AA86',
      'Floral blue': '#90A6C7',
      'Polka brown': '#3F2B23',
    },
    sizes: ['One Size'],
    measurements: { 'One Size': 'Bust stretch up to 120 cm · Panjang 58 cm' },
    sizeTable: {
      head: 'Ukuran | Bust | Length',
      rows: ['One Size | stretch up to 120 cm | 58 cm'],
    },
    deets: 'One Size · Bust stretch up to 120 cm',
    description:
      'Poppy Smock Top\n\nAtasan peplum smock wanita untuk daily wear maupun summer top. Hadir dalam pilihan nuansa floral, polos, dan polkadot.\n\nUkuran One Size:\n- Lingkar dada: stretch up to 120 cm\n- Panjang baju: 58 cm\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'camelia-blouse',
    name: 'Camelia Blouse',
    category: 'Tops',
    price: 250000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Porcelain.webp',
      '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Dusty%20Pink.webp',
      '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Espresso.webp',
    ],
    img: '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Porcelain.webp',
    imgBack: '',
    variantImages: {
      Porcelain: '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Porcelain.webp',
      'Dusty Pink': '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Dusty%20Pink.webp',
      Espresso: '/images/variants/Camelia%20Blouse/Camelia%20Blouse-Espresso.webp',
    },
    variants: ['Porcelain', 'Dusty Pink', 'Espresso'],
    swatchColors: { Porcelain: '#F7F4EE', 'Dusty Pink': '#EBC2C6', Espresso: '#3B2A1E' },
    sizes: ['One Size'],
    measurements: { 'One Size': 'Bust 120 cm · Panjang 60 cm' },
    sizeTable: {
      head: 'Ukuran | Bust | Length',
      rows: ['One Size | 120 cm | 60 cm'],
    },
    deets: 'One Size · Bust 120 cm',
    description:
      'Camelia Blouse\n\nBlouse motif bunga yang elegan untuk acara kondangan, pesta, dan Lebaran Raya. Siluetnya lapang dan nyaman dipakai sepanjang hari.\n\nUkuran One Size:\n- Lingkar dada: 120 cm\n- Panjang baju: 60 cm\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'balloon-pants',
    name: 'Balloon Pants',
    category: 'Bottoms',
    price: 199000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Balloon%20Pants/Balloon%20Pants-Beige.webp',
      '/images/variants/Balloon%20Pants/Balloon%20Pants-Hitam.webp',
      '/images/variants/Balloon%20Pants/Balloon%20Pants-Ivory.webp',
      '/images/variants/Balloon%20Pants/Balloon%20Pants-Mahogany.webp',
    ],
    img: '/images/variants/Balloon%20Pants/Balloon%20Pants-Ivory.webp',
    imgBack: '',
    variantImages: {
      beige: '/images/variants/Balloon%20Pants/Balloon%20Pants-Beige.webp',
      black: '/images/variants/Balloon%20Pants/Balloon%20Pants-Hitam.webp',
      ivory: '/images/variants/Balloon%20Pants/Balloon%20Pants-Ivory.webp',
      mahogany: '/images/variants/Balloon%20Pants/Balloon%20Pants-Mahogany.webp',
    },
    variants: ['ivory', 'mahogany', 'black', 'beige'],
    swatchColors: { ivory: '#F7F2E7', mahogany: '#643B46', black: '#1A1918', beige: '#DFD2C0' },
    sizes: ['All Size'],
    measurements: { 'All Size': 'Pinggang 66–100 cm · Panjang 100 cm' },
    sizeTable: {
      head: 'Size | Waist | Length',
      rows: ['All Size | 66–100 cm | 100 cm'],
    },
    deets: 'All Size (fit to XL) · Pinggang 66–100 cm',
    description:
      'Balloon Pants\n\nCelana berpotongan balloon yang nyaman dengan pinggang fleksibel hingga ukuran XL. Cocok dipadukan dengan blouse, tunik, maupun atasan harian.\n\nUkuran All Size:\n- Lingkar pinggang: 66–100 cm\n- Panjang celana: 100 cm\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
  {
    id: 'dahlia-oneset',
    name: 'Dahlia Oneset',
    category: 'Tops',
    price: 295000,
    featured: true,
    newArrival: true,
    images: [
      '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Oat.webp',
      '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Cream.webp',
      '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Blouse%20Cream.webp',
      '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Dark%20Brown.webp',
      '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Blouse%20Dark%20Brown.webp',
      '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Brown.webp',
      '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Blouse%20Brown.webp',
      '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Black.webp',
    ],
    img: '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Oat.webp',
    imgBack: '',
    variantImages: {
      oat: '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Oat.webp',
      cream: '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Cream.webp',
      'dark brown': '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Dark%20Brown.webp',
      brown: '/images/variants/Dahlia%20Oneset/Dahlia%20Oneset-Oneset%20Brown.webp',
    },
    variants: ['oat', 'cream', 'dark brown', 'brown'],
    swatchColors: { oat: '#E3D9C8', cream: '#F7F4EE', 'dark brown': '#3B2A1E', brown: '#7A6356' },
    sizes: ['S/M', 'L/XL'],
    measurements: {
      'S/M': 'Bust 100 cm · Panjang 60 cm',
      'L/XL': 'Bust 110 cm · Panjang 63 cm',
    },
    sizeTable: {
      head: 'Size | Bust | Length',
      rows: ['S/M | 100 cm | 60 cm', 'L/XL | 110 cm | 63 cm'],
    },
    deets: 'Top + Pants · Pinggang 66–72/70–85 cm · Panjang 100 cm',
    description:
      'Dahlia Oneset\n\nSet atasan dan celana dalam satu paket untuk tampilan serasi. Tersedia dalam empat pilihan warna yang mudah dipadukan untuk acara santai maupun semi formal.\n\nAtasan & celana S/M:\n- Lingkar dada: 100 cm\n- Panjang atasan: 60 cm\n- Lingkar pinggang celana: 66–72 cm\n- Panjang celana: 100 cm\n\nAtasan & celana L/XL:\n- Lingkar dada: 110 cm\n- Panjang atasan: 63 cm\n- Lingkar pinggang celana: 70–85 cm\n- Panjang celana: 100 cm\n\nWajib video unboxing untuk klaim pengembalian apabila terdapat kerusakan pada produk.',
  },
];

export const LOOKBOOK_ITEMS: LookbookItem[] = [
  {
    src: BRAND_ASSETS.heroBase,
    cap: 'Tiga padu padan LOCAPOLA',
    productId: 'kenanga-tunik',
  },
  {
    src: '/images/locapola-polka-alt.jpg',
    cap: 'Polka Jacket warna putih',
    productId: 'polka-jacket',
  },
  {
    src: '/images/locapola-ivy-pants.jpg',
    cap: 'Ivy Pleated Pants tiga warna',
    productId: 'ivy-pleats-pants',
  },
  {
    src: '/images/locapola-aster.jpg',
    cap: 'Aster Blouse warna Mahogany',
    productId: 'aster-blouse',
  },
  {
    src: '/images/locapola-petal-oat.jpg',
    cap: 'Petal Blouse warna Oat',
    productId: 'petal-blouse',
  },
  {
    src: '/images/locapola-campaign.jpg',
    cap: 'Aster Blouse hitam di luar ruang',
    productId: 'aster-blouse',
  },
  {
    src: '/images/bottom.png',
    cap: 'Padu padan dua warna',
    productId: 'kenanga-tunik',
  },
  {
    src: '/images/locapola-aster-alt.jpg',
    cap: 'Aster Blouse warna Broken White',
    productId: 'aster-blouse',
  },
  {
    src: '/images/locapola-polka.jpg',
    cap: 'Polka Jacket warna hitam',
    productId: 'polka-jacket',
  },
  {
    src: '/images/locapola-petal-black.jpg',
    cap: 'Petal Blouse warna Dark Brown',
    productId: 'petal-blouse',
  },
  {
    src: '/images/asterblousefloralpinl.png',
    cap: 'Aster Blouse motif floral',
    productId: 'aster-blouse',
  },
  {
    src: '/images/asterblousedenim.png',
    cap: 'Aster Blouse warna Denim',
    productId: 'aster-blouse',
  },
];

export const INFO_CONTENT: Record<InfoModalKey, { title: string; paragraphs: string[] }> = {
  size: {
    title: 'Panduan Ukuran',
    paragraphs: ['Toleransi pengukuran manual 1–2 cm. Detail ukuran tersedia pada jendela detail produk.'],
  },
  shipping: {
    title: 'Informasi Pengiriman',
    paragraphs: [
      'Pesanan dikirim melalui JNE, POS Indonesia, atau TIKI. Estimasi waktu dan biaya ongkos kirim dihitung dari kota asal, kota tujuan, berat paket, serta layanan kurir yang dipilih saat checkout.',
    ],
  },
  returns: {
    title: 'Penukaran & Pengembalian',
    paragraphs: [
      'Penukaran ukuran atau keluhan produk bisa diajukan lewat kanal layanan pelanggan resmi LOCAPOLA, dengan menyertakan nomor pesanan dan video unboxing. Ketentuan detail mengikuti kebijakan resmi toko.',
    ],
  },
  faq: {
    title: 'Pertanyaan yang Sering Diajukan',
    paragraphs: [
      'Bagaimana cara memesan? Pilih produk, warna, dan ukuran yang diinginkan, masukkan ke tas belanja, lalu lanjutkan ke halaman checkout.',
      'Status pembayaran di website ini? Dengan konfigurasi Supabase, checkout memakai RajaOngkir untuk ongkir dan Komerce Payment untuk QRIS atau virtual account. Tanpa konfigurasi, ringkasan pesanan demo tetap ditampilkan.',
    ],
  },
  privacy: {
    title: 'Kebijakan Privasi',
    paragraphs: [
      'Data nama, nomor WhatsApp, email, dan alamat pengiriman digunakan untuk memproses pesanan, ongkir, dan pembayaran melalui Supabase serta provider yang dipilih. API key provider tetap disimpan di sisi server.',
    ],
  },
  terms: {
    title: 'Syarat & Ketentuan',
    paragraphs: [
      'Harga produk mengacu pada daftar harga resmi LOCAPOLA terbaru. Ketersediaan warna dan ukuran mengikuti stok katalog resmi saat pemesanan dikonfirmasi.',
    ],
  },
  support: {
    title: 'Layanan Pelanggan',
    paragraphs: [
      `Untuk bantuan pemesanan, pertanyaan ukuran, atau konfirmasi stok, hubungi admin resmi LOCAPOLA lewat WhatsApp di ${WHATSAPP_CONTACT.number} atau DM Instagram @locapola.id.`,
    ],
  },
};

export const FILTER_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'All', label: 'SEMUA (12)' },
  { id: 'Tops', label: 'TOPS' },
  { id: 'Outerwear', label: 'OUTERWEAR' },
  { id: 'Bottoms', label: 'BOTTOMS' },
];

export const NAV_ITEMS = [
  { id: 'home', idx: '01', label: 'Beranda' },
  { id: 'shop', idx: '02', label: 'Katalog' },
  { id: 'faq', idx: '03', label: 'FAQ' },
  { id: 'contact', idx: '04', label: 'Kontak' },
] as const;

export function formatRp(n: number): string {
  return 'Rp' + Number(n).toLocaleString('id-ID');
}

export function formatIdr(n: number): string {
  return 'IDR ' + Number(n).toLocaleString('id-ID');
}

export function calculateCartTotals(cart: CartItem[]) {
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const bundleDiscount =
    totalQty >= 3
      ? PROMOTIONS.bundle.buy3Discount
      : totalQty === 2
        ? PROMOTIONS.bundle.buy2Discount
        : 0;
  const discount = Math.min(bundleDiscount, subtotal);
  const discountLabel =
    totalQty >= 3
      ? 'Diskon Bundle (Buy 3+)'
      : totalQty === 2
        ? 'Diskon Bundle (Buy 2)'
        : '';

  return {
    totalQty,
    subtotal,
    discount,
    discountLabel,
    total: Math.max(0, subtotal - discount),
  };
}
