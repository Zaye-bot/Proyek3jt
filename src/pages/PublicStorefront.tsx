import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  INFO_CONTENT,
  LOOKBOOK_ITEMS,
  PRODUCTS,
  findProductVariant,
  type CartItem,
  type CategoryFilter,
  type InfoModalKey,
  type Product,
} from '../data/catalog';
import { fetchCatalogData, buildLookbookItems, createEmptyInfoContent } from '../lib/catalogApi';
import { Header } from '../components/Header';
import { Hero } from '../components/Hero';
import { ProductCatalog } from '../components/ProductCatalog';
import { CampaignBanner } from '../components/CampaignBanner';
import { CustomerInfoSection } from '../components/CustomerInfoSection';
import { AboutSection } from '../components/AboutSection';
import { Footer } from '../components/Footer';
import { CartDrawer } from '../components/CartDrawer';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { CheckoutModal } from '../components/CheckoutModal';
import { CommerceCheckoutModal } from '../components/CommerceCheckoutModal';
import { PurchaseChoiceModal } from '../components/PurchaseChoiceModal';
import { InfoModal, Lightbox, Toast } from '../components/UtilityOverlays';
import { runViewTransition } from '../lib/viewTransitions';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  createCartItem,
  createPurchaseRequest,
  getSelectedCartItems,
  isSameCartLine,
  removePurchasedCartItems,
  type PurchaseRequest,
} from '../lib/cart';
import { getCurrentUser, onAuthUserChange, signOut, type AuthUser } from '../lib/auth';
import { SeoManager } from '../components/SeoManager';
import { ProductPage } from './ProductPage';
import { CategoryPage } from './CategoryPage';
import { NotFoundPage } from './NotFoundPage';
import {
  PUBLIC_NAVIGATION_EVENT,
  categoryPath,
  normalizePathname,
  parsePublicRoute,
  productPath,
  sectionHref,
} from '../lib/routes';

const CART_KEY = 'locapola_cart_v1';
const SECTION_IDS = ['home', 'collection', 'about', 'contact'];
const USE_LIVE_CATALOG = isSupabaseConfigured && Boolean(supabase);

function loadCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function PublicStorefront() {
  const [pathname, setPathname] = useState(() => normalizePathname(window.location.pathname));
  const route = useMemo(() => parsePublicRoute(pathname), [pathname]);
  const [products, setProducts] = useState<Product[]>(() => USE_LIVE_CATALOG ? [] : PRODUCTS);
  const [infoContent, setInfoContent] = useState(() => USE_LIVE_CATALOG ? createEmptyInfoContent() : INFO_CONTENT);
  const [lookbookItems, setLookbookItems] = useState(() => USE_LIVE_CATALOG ? [] : LOOKBOOK_ITEMS);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>(() => USE_LIVE_CATALOG ? 'loading' : 'ready');
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [cart, setCart] = useState<CartItem[]>(loadCart);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState('home');

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [purchaseRequest, setPurchaseRequest] = useState<PurchaseRequest | null>(null);
  const [directCheckoutItems, setDirectCheckoutItems] = useState<CartItem[] | null>(null);
  const [infoKey, setInfoKey] = useState<InfoModalKey | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const navigatePublic = useCallback((path: string, replace = false) => {
    const nextPath = path.startsWith('/') ? path : `/${path}`;
    if (replace) window.history.replaceState({}, '', nextPath);
    else window.history.pushState({}, '', nextPath);
    window.dispatchEvent(new Event(PUBLIC_NAVIGATION_EVENT));
  }, []);

  useEffect(() => {
    const syncPathname = () => setPathname(normalizePathname(window.location.pathname));
    window.addEventListener('popstate', syncPathname);
    window.addEventListener(PUBLIC_NAVIGATION_EVENT, syncPathname);
    return () => {
      window.removeEventListener('popstate', syncPathname);
      window.removeEventListener(PUBLIC_NAVIGATION_EVENT, syncPathname);
    };
  }, []);

  // Consolidate the legacy modal/state URLs instead of indexing duplicates.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const productParam = params.get('product');
    if (productParam) {
      navigatePublic(productPath(productParam), true);
      return;
    }
    if (params.get('openCart') === '1') {
      navigatePublic('/cart', true);
      setCartOpen(true);
    }
  }, [navigatePublic]);

  useEffect(() => {
    if ('canonicalPath' in route && route.canonicalPath !== pathname) {
      navigatePublic(route.canonicalPath, true);
    }
  }, [navigatePublic, pathname, route]);

  useEffect(() => {
    if (route.kind === 'private' && route.page === 'cart') {
      setCartOpen(true);
      setCheckoutOpen(false);
      setDirectCheckoutItems(null);
    } else if (route.kind === 'private' && route.page === 'checkout') {
      setCheckoutOpen(true);
      setCartOpen(false);
    } else {
      setCartOpen(false);
      setCheckoutOpen(false);
      setDirectCheckoutItems(null);
    }
    if (route.kind !== 'home') setSelectedProduct(null);
  }, [route]);

  useEffect(() => {
    void getCurrentUser().then(setAuthUser);
    return onAuthUserChange(setAuthUser);
  }, []);

  useEffect(() => {
    // Local demo data is used only when no backend is configured. A configured
    // live catalog must never silently fall back to demo products/content.
    if (!USE_LIVE_CATALOG) return;
    let cancelled = false;
    setCatalogStatus('loading');
    setCatalogError(null);
    (async () => {
      try {
        const data = await fetchCatalogData();
        if (cancelled) return;
        setProducts(data.products);
        setInfoContent(data.infoContent);
        setLookbookItems(buildLookbookItems(data.products));
        setCatalogStatus('ready');
      } catch (err) {
        if (cancelled) return;
        console.error('Gagal memuat katalog live dari Supabase:', err);
        setProducts([]);
        setInfoContent(createEmptyInfoContent());
        setLookbookItems([]);
        setCatalogError(err instanceof Error ? err.message : 'Gagal memuat katalog.');
        setCatalogStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [catalogAttempt]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    if (products.length === 0) return;
    setCart((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const product = products.find((candidate) => candidate.id === item.id);
        if (!product) return item;
        const option = findProductVariant(product, item.size, item.variant, item.variantId);
        // Keep an unavailable legacy line visible instead of silently changing it.
        if (product.variantOptions?.length && !option) return item;
        const refreshed = createCartItem(product, item.size, item.qty, item.variant, item.variantId);
        if (
          item.price === refreshed.price && item.variantId === refreshed.variantId &&
          item.name === refreshed.name && item.variant === refreshed.variant
        ) return item;
        changed = true;
        return {
          ...item,
          name: refreshed.name,
          price: refreshed.price,
          img: refreshed.img,
          variant: refreshed.variant,
          variantId: refreshed.variantId,
        };
      });
      return changed ? next : prev;
    });
  }, [products]);

  useEffect(() => {
    const anyOverlayOpen =
      cartOpen ||
      checkoutOpen ||
      selectedProduct !== null ||
      purchaseRequest !== null ||
      infoKey !== null ||
      lightboxIdx !== null;

    if (!anyOverlayOpen) return;
    const body = document.body;
    const root = document.documentElement;
    const previousBodyOverflow = body.style.overflow;
    const previousRootOverflow = root.style.overflow;
    body.style.overflow = 'hidden';
    root.style.overflow = 'hidden';
    return () => {
      body.style.overflow = previousBodyOverflow;
      root.style.overflow = previousRootOverflow;
    };
  }, [cartOpen, checkoutOpen, selectedProduct, purchaseRequest, infoKey, lightboxIdx]);

  useEffect(() => {
    const onScroll = () => {
      const scrollY = window.scrollY + 180;
      let current = 'home';
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollY) current = id;
      }
      setActiveSection(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (purchaseRequest !== null) setPurchaseRequest(null);
        else if (lightboxIdx !== null) setLightboxIdx(null);
        else if (infoKey !== null) setInfoKey(null);
        else if (selectedProduct !== null) setSelectedProduct(null);
        else if (checkoutOpen) {
          setCheckoutOpen(false);
          if (route.kind === 'private' && route.page === 'checkout') navigatePublic('/cart');
        } else if (cartOpen) {
          setCartOpen(false);
          if (route.kind === 'private' && route.page === 'cart') navigatePublic(sectionHref('shop'));
        }
      } else if (lightboxIdx !== null && e.key === 'ArrowLeft') {
        setLightboxIdx((idx) =>
          idx === null ? null : (idx - 1 + lookbookItems.length) % lookbookItems.length
        );
      } else if (lightboxIdx !== null && e.key === 'ArrowRight') {
        setLightboxIdx((idx) => (idx === null ? null : (idx + 1) % lookbookItems.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, infoKey, selectedProduct, purchaseRequest, checkoutOpen, cartOpen, lookbookItems.length, navigatePublic, route]);

  const scrollToSection = useCallback((id: string) => {
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 64;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, []);

  const handleNavigate = useCallback(
    (id: string) => {
      if (route.kind === 'home') {
        scrollToSection(id);
        return;
      }
      navigatePublic(sectionHref(id));
      if (id === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
      else window.setTimeout(() => scrollToSection(id), 160);
    },
    [navigatePublic, route.kind, scrollToSection]
  );

  const handleSelectCategoryAndScroll = useCallback(
    (cat: CategoryFilter) => {
      if (cat !== 'All') {
        navigatePublic(categoryPath(cat));
        return;
      }
      if (route.kind === 'home') {
        setActiveCategory('All');
        scrollToSection('shop');
      } else {
        navigatePublic(sectionHref('shop'));
      }
    },
    [navigatePublic, route.kind, scrollToSection]
  );

  const handleOpenProduct = useCallback(
    (product: Product) => {
      if (route.kind === 'home') runViewTransition(() => setSelectedProduct(product));
      else navigatePublic(productPath(product.id));
    },
    [navigatePublic, route.kind]
  );

  const handleRequestPurchase = useCallback(
    (product: Product, size?: string, qty = 1, variant?: string, variantId?: string) => {
      setSelectedProduct(null);
      setPurchaseRequest(createPurchaseRequest(product, size, qty, variant, variantId));
    },
    [],
  );

  const handleSearchClick = useCallback(() => {
    if (route.kind === 'home') {
      scrollToSection('shop');
      window.setTimeout(() => searchInputRef.current?.focus(), 420);
      return;
    }
    navigatePublic(sectionHref('shop'));
    window.setTimeout(() => {
      scrollToSection('shop');
      searchInputRef.current?.focus();
    }, 180);
  }, [navigatePublic, route.kind, scrollToSection]);

  const handleOpenBag = useCallback(() => navigatePublic('/cart'), [navigatePublic]);

  const closeCart = useCallback(() => {
    setCartOpen(false);
    if (route.kind === 'private' && route.page === 'cart') navigatePublic(sectionHref('shop'));
  }, [navigatePublic, route]);

  const closeCheckout = useCallback(() => {
    setCheckoutOpen(false);
    setDirectCheckoutItems(null);
    if (route.kind === 'private' && route.page === 'checkout') navigatePublic('/cart');
  }, [navigatePublic, route]);

  const handleAddToCart = useCallback(
    (product: Product, size?: string, qty = 1, variant?: string, variantId?: string) => {
      const newItem = createCartItem(product, size, qty, variant, variantId);
      setCart((prev) => {
        const idx = prev.findIndex((item) => isSameCartLine(item, newItem));
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            ...newItem,
            variantId: newItem.variantId,
            qty: next[idx].qty + newItem.qty,
            selected: true,
          };
          return next;
        }
        return [...prev, newItem];
      });
      const detail = [newItem.variant, newItem.size].filter(Boolean).join(', ');
      showToast(`${product.name} (${detail}) masuk ke tas`);
    },
    [showToast]
  );

  const handleBuyNow = useCallback(
    (product: Product, size?: string, qty = 1, variant?: string, variantId?: string) => {
      setDirectCheckoutItems([createCartItem(product, size, qty, variant, variantId)]);
      setPurchaseRequest(null);
      setCartOpen(false);
      navigatePublic('/checkout');
    },
    [navigatePublic]
  );

  const handleUpdateQty = useCallback((index: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const item = next[index];
      if (!item) return prev;
      const newQty = item.qty + delta;
      if (newQty <= 0) next.splice(index, 1);
      else next[index] = { ...item, qty: newQty };
      return next;
    });
  }, []);

  const handleRemoveItem = useCallback((index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleToggleCartItem = useCallback((index: number) => {
    setCart((prev) =>
      prev.map((item, itemIndex) =>
        itemIndex === index ? { ...item, selected: !(item.selected !== false) } : item,
      ),
    );
  }, []);

  const handleToggleAllCartItems = useCallback(() => {
    setCart((prev) => {
      const allSelected = prev.every((item) => item.selected !== false);
      return prev.map((item) => ({ ...item, selected: !allSelected }));
    });
  }, []);

  const handleCheckout = useCallback(() => {
    const itemsToCheckout = getSelectedCartItems(cart);
    if (itemsToCheckout.length === 0) {
      showToast('Pilih minimal satu item untuk checkout.');
      return;
    }
    setDirectCheckoutItems(null);
    setCartOpen(false);
    navigatePublic('/checkout');
  }, [cart, navigatePublic, showToast]);

  const handleCompleteOrder = useCallback(
    (purchasedItems: CartItem[]) => {
      if (directCheckoutItems) {
        setDirectCheckoutItems(null);
        return;
      }
      setCart((prev) => removePurchasedCartItems(prev, purchasedItems));
    },
    [directCheckoutItems],
  );

  const selectedCartItems = getSelectedCartItems(cart);
  const checkoutItems = directCheckoutItems ?? selectedCartItems;
  const totalBagCount = cart.reduce((sum, item) => sum + item.qty, 0);

  const loadingCatalog = (
    <section id="shop" className="bg-background">
      <div className="shell-container px-5 pb-20 pt-12 sm:px-8 lg:pb-28">
        <p className="text-sm text-muted">{USE_LIVE_CATALOG ? 'Memuat katalog dari Supabase…' : 'Memuat katalog…'}</p>
      </div>
    </section>
  );

  const retryCatalog = () => {
    setCatalogStatus('loading');
    setCatalogError(null);
    setCatalogAttempt((attempt) => attempt + 1);
  };

  const catalogErrorView = (
    <section id="shop" className="bg-background">
      <div className="shell-container px-5 py-12 sm:px-8">
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
          <p className="font-medium">Katalog live tidak dapat dimuat.</p>
          <p className="mt-1">Data lokal tidak ditampilkan agar tidak mengelirukan sebagai data live. {catalogError}</p>
          <button type="button" className="button-secondary mt-4 min-h-11 px-4" onClick={retryCatalog}>Coba lagi</button>
        </div>
      </div>
    </section>
  );

  const renderMain = () => {
    if (route.kind === 'not-found') return <NotFoundPage />;

    if (route.kind === 'product') {
      if (catalogStatus === 'loading') return loadingCatalog;
      if (catalogStatus === 'error' && USE_LIVE_CATALOG) return catalogErrorView;
      const product = products.find((item) => item.id === route.slug);
      if (!product) return <NotFoundPage />;
      return (
        <ProductPage
          product={product}
          onPurchase={handleRequestPurchase}
          onOpenSizeGuide={() => setInfoKey('size')}
          onNavigate={navigatePublic}
        />
      );
    }

    if (route.kind === 'category') {
      if (catalogStatus === 'loading') return loadingCatalog;
      if (catalogStatus === 'error' && USE_LIVE_CATALOG) return catalogErrorView;
      return (
        <CategoryPage
          category={route.category}
          products={products}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchInputRef={searchInputRef}
          onCategoryChange={handleSelectCategoryAndScroll}
          onOpenProduct={handleOpenProduct}
          onQuickAdd={handleRequestPurchase}
          onNavigate={navigatePublic}
        />
      );
    }

    // Cart and checkout keep the storefront behind their private overlays.
    return (
      <>
        <Hero />
        <AboutSection />
        <CampaignBanner onExplore={() => handleNavigate('shop')} />

        <div id="collection" className="scroll-mt-20" />
        {catalogStatus === 'loading' ? (
          loadingCatalog
        ) : catalogStatus === 'error' && USE_LIVE_CATALOG ? (
          catalogErrorView
        ) : (
          <ProductCatalog
            products={products}
            activeCategory={activeCategory}
            onCategoryChange={handleSelectCategoryAndScroll}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchInputRef={searchInputRef}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={handleRequestPurchase}
          />
        )}

        {catalogStatus === 'error' && catalogError && !USE_LIVE_CATALOG ? (
          <div className="shell-container px-5 pb-6 sm:px-8">
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Katalog lokal ditampilkan karena Supabase belum tersedia: {catalogError}
            </p>
          </div>
        ) : null}
        <CustomerInfoSection infoContent={infoContent} />
      </>
    );
  };

  return (
    <div className="motion-page-enter min-h-screen bg-background text-foreground">
      <SeoManager route={route} products={products} catalogStatus={catalogStatus} />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-xl focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-ink"
      >
        Skip to content
      </a>

      <Header
        bagCount={totalBagCount}
        activeSection={activeSection}
        overlay={route.kind === 'home'}
        authUser={authUser}
        onSignOut={async () => {
          await signOut();
          setAuthUser(null);
          showToast('Kamu sudah keluar.');
        }}
        onNavigate={handleNavigate}
        onSearchClick={handleSearchClick}
        onOpenBag={handleOpenBag}
      />

      <main id="main">{renderMain()}</main>

      <Footer
        products={products}
        onNavigate={handleNavigate}
        onSelectCategory={handleSelectCategoryAndScroll}
        onOpenInfo={setInfoKey}
        onToast={showToast}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={closeCart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onToggleSelect={handleToggleCartItem}
        onToggleSelectAll={handleToggleAllCartItems}
        onContinueShopping={() => {
          setCartOpen(false);
          navigatePublic(sectionHref('shop'));
        }}
        onCheckout={handleCheckout}
      />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => runViewTransition(() => setSelectedProduct(null))}
        onPurchase={handleRequestPurchase}
        onOpenSizeGuide={() => setInfoKey('size')}
      />

      {isSupabaseConfigured ? (
        <CommerceCheckoutModal
          open={checkoutOpen}
          items={checkoutItems}
          onClose={closeCheckout}
          onCompleteOrder={handleCompleteOrder}
        />
      ) : (
        <CheckoutModal
          open={checkoutOpen}
          items={checkoutItems}
          onClose={closeCheckout}
        />
      )}

      <PurchaseChoiceModal
        request={purchaseRequest}
        onClose={() => setPurchaseRequest(null)}
        onBuyNow={(request) => {
          setPurchaseRequest(null);
          void handleBuyNow(request.product, request.size, request.qty, request.variant, request.variantId);
        }}
        onAddToCart={(request) => {
          setPurchaseRequest(null);
          handleAddToCart(request.product, request.size, request.qty, request.variant, request.variantId);
        }}
      />

      <InfoModal infoKey={infoKey} contentMap={infoContent} onClose={() => setInfoKey(null)} />

      <Lightbox
        index={lightboxIdx}
        items={lookbookItems}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
