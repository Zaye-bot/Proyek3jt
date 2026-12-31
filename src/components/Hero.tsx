import { useRef } from 'react';
import { BRAND_ASSETS } from '../data/catalog';
import { useParallaxImage } from '../hooks/useParallaxImage';

export function Hero() {
  const imgRef = useRef<HTMLImageElement | null>(null);
  useParallaxImage(imgRef);
  return (
    <section id="home" className="relative max-w-full overflow-hidden bg-background">
      <div className="grid w-full grid-cols-1 lg:min-h-screen lg:grid-cols-[52%_48%]">
        <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface lg:aspect-auto lg:min-h-full">
          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-background/40 via-transparent to-transparent" />
          <img
            src={BRAND_ASSETS.heroBase}
            alt="Editorial busana wanita kontemporer LOCAPOLA"
            width={1350}
            height={1688}
            fetchPriority="high"
            referrerPolicy="no-referrer"
            decoding="async"
            ref={imgRef}
            className="block h-full w-full object-cover object-[center_15%] will-change-transform"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
          />
        </div>

        <div className="flex flex-col items-center justify-between gap-6 bg-background px-6 py-9 text-center sm:px-10 sm:py-10 lg:gap-5 lg:px-12 lg:py-8">
          <img
            src={BRAND_ASSETS.logo}
            alt="Monogram LOCAPOLA"
            width={48}
            height={48}
            referrerPolicy="no-referrer"
            className="brand-mark mx-auto block h-12 w-12 object-contain"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />

          <h1
            className="font-editorial mx-auto max-w-[14ch] text-[2.25rem] font-medium uppercase leading-[0.96] tracking-[0.02em] text-foreground sm:text-[2.75rem] xl:text-[3.1rem]"
            style={{ textWrap: 'balance' }}
          >
            LET
            <br />
            EVERYDAY
            <br />
            BLOOM
          </h1>

          <div
            className="mx-auto grid w-full max-w-[21rem] grid-cols-2 gap-[5px]"
            aria-label="Cuplikan koleksi editorial LOCAPOLA"
          >
            {BRAND_ASSETS.heroCollage.map((tile, idx) => (
              <div key={idx} className="aspect-square overflow-hidden bg-surface">
                <img
                  src={tile.src}
                  alt={tile.alt}
                  width={960}
                  height={1280}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="block h-full w-full object-cover object-[center_12%] transition-transform duration-500 hover:scale-105"
                  onError={(e) => {
                    e.currentTarget.style.opacity = '0';
                  }}
                />
              </div>
            ))}
          </div>

          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/85">
            LOCAPOLA — KOLEKSI SEHARI-HARI
          </div>
        </div>
      </div>
    </section>
  );
}
