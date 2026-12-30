import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Heart,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MessageCircle,
  X,
  Sparkles,
  Instagram,
  Send,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CATEGORIES,
  EDITORIAL_COLLECTIONS,
  HERO_SLIDES,
  INITIAL_PRODUCTS,
  STORE_CONFIG,
} from './data/greyBeautyCatalog';
import { CartItem, CategoryId, Product } from './types/shop';
import { ProductCard, formatPrice } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { InventoryPanel } from './components/InventoryPanel';
import { OwnerAuthGate } from './components/OwnerAuthGate';
import {
  auth,
  checkIsAdminUser,
  signInOwnerWithGoogle,
  signInOwnerWithUsername,
  signOutOwner,
  testConnection,
} from './firebase';
import {
  createProductInFirestore,
  deleteProductInFirestore,
  fetchProductsFromFirestore,
  seedCatalogToFirestore,
  updateProductInFirestore,
  updateProductStockInFirestore,
} from './services/inventoryService';

const CART_STORAGE_KEY = 'grey_beauty_cart_v3';
const FAVORITES_STORAGE_KEY = 'grey_beauty_favorites_v3';
const PAGE_SIZE = 20;
const MOBILE_PAGE_SIZE = 8;

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  return path === '/admin' || params.get('admin') === '1';
}

export default function App() {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(false);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState<boolean>(false);

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isAdminPath());
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState<CategoryId>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const pageSize = isMobile ? MOBILE_PAGE_SIZE : PAGE_SIZE;
  const [visibleLimit, setVisibleLimit] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? MOBILE_PAGE_SIZE : PAGE_SIZE
  );

  const [heroIndex, setHeroIndex] = useState(0);
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [infoModal, setInfoModal] = useState<{ title: string; body: string } | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const catalogRef = useRef<HTMLElement | null>(null);
  const bestSellersScrollRef = useRef<HTMLDivElement | null>(null);
  const newArrivalsScrollRef = useRef<HTMLDivElement | null>(null);
  const heroTouchStartX = useRef<number | null>(null);
  const bestSellersPausedRef = useRef<boolean>(false);
  const bestSellersResumeTimerRef = useRef<number | null>(null);

  // Listen to browser navigation for /admin route
  useEffect(() => {
    const handlePopState = () => setIsAdminRoute(isAdminPath());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Auth readiness & admin check
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const allowed = await checkIsAdminUser(user);
        setIsAuthorizedAdmin(allowed);
      } else {
        setIsAuthorizedAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Validate Firestore connection and load public catalog once on mount
  useEffect(() => {
    let active = true;
    const bootstrapCatalog = async () => {
      await testConnection();
      try {
        const remoteProducts = await fetchProductsFromFirestore();
        if (!active) return;
        if (remoteProducts.length > 0) {
          setProducts(remoteProducts);
          setIsCloudSynced(true);
        } else {
          setIsCloudSynced(false);
        }
      } catch (err) {
        console.error('Could not load Firestore catalog, keeping local fallback:', err);
      }
    };
    void bootstrapCatalog();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  // Keep cart synced when inventory updates or removes products
  useEffect(() => {
    setCart((prev) =>
      prev
        .map((item) => {
          const latest = products.find((p) => p.id === item.product.id);
          if (!latest || latest.stock <= 0) return null;
          return {
            product: latest,
            quantity: Math.min(item.quantity, latest.stock),
          };
        })
        .filter((item): item is CartItem => item !== null)
    );
  }, [products]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const handleChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 360);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setVisibleLimit(isMobile ? MOBILE_PAGE_SIZE : PAGE_SIZE);
  }, [activeCategory, searchQuery, showFavoritesOnly, isMobile]);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  // Seamless infinite sideways glide for "Más vendidos"
  useEffect(() => {
    if (isAdminRoute) return;
    const el = bestSellersScrollRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime = performance.now();
    let pos = el.scrollLeft;
    const speedPxPerMs = 0.045; // ~45px/sec gentle continuous glide

    const step = (now: number) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;

      const halfWidth = el.scrollWidth / 2;
      if (bestSellersPausedRef.current || halfWidth <= 0) {
        pos = el.scrollLeft;
      } else {
        // Resync if user manually scrolled/clicked an arrow
        if (Math.abs(el.scrollLeft - Math.round(pos)) > 4) {
          pos = el.scrollLeft;
        }
        pos += dt * speedPxPerMs;
        if (pos >= halfWidth) {
          pos -= halfWidth;
        }
        el.scrollLeft = pos;
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (bestSellersResumeTimerRef.current !== null) {
        window.clearTimeout(bestSellersResumeTimerRef.current);
      }
    };
  }, [isAdminRoute]);

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    cart.forEach((item) => {
      map[item.product.id] = item.quantity;
    });
    return map;
  }, [cart]);

  const bestSellers = useMemo(() => {
    const flagged = products.filter((p) => p.isBestSeller && p.stock > 0);
    return flagged.length > 0 ? flagged.slice(0, 10) : products.slice(0, 8);
  }, [products]);

  const newArrivals = useMemo(() => {
    const flagged = products.filter((p) => p.isNewArrival && p.stock > 0);
    return flagged.length > 0 ? flagged.slice(0, 10) : products.slice(0, 8);
  }, [products]);

  const spotlightProducts = useMemo(() => {
    const flagged = products.filter(
      (p) => p.isFeatured && p.id !== 'prod-tree-hut-watermelon'
    );
    const list = flagged.length > 0 ? [...flagged] : products.slice(0, 3);
    list.sort((a, b) => {
      const aMed = a.brand.toLowerCase().includes('medicube') ? 0 : 1;
      const bMed = b.brand.toLowerCase().includes('medicube') ? 0 : 1;
      return aMed - bMed;
    });
    return list;
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (showFavoritesOnly && !favorites.includes(product.id)) {
        return false;
      }
      if (activeCategory !== 'todos' && product.category !== activeCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          product.name.toLowerCase().includes(q) ||
          product.brand.toLowerCase().includes(q) ||
          product.line.toLowerCase().includes(q) ||
          product.shortDescription.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, activeCategory, searchQuery, showFavoritesOnly, favorites]);

  const shouldPaginate =
    isMobile ||
    (activeCategory === 'todos' && searchQuery.trim() === '' && !showFavoritesOnly);

  const displayedProducts = useMemo(() => {
    if (!shouldPaginate) {
      return filteredProducts;
    }
    return filteredProducts.slice(0, visibleLimit);
  }, [filteredProducts, shouldPaginate, visibleLimit]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 2800);
  };

  const handleAddToCart = (product: Product, quantity: number) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + quantity) }
            : item
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, quantity) }];
    });
    showToast(`${product.name} agregado a tu carrito`);
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, quantity: Math.min(item.product.stock, quantity) }
          : item
      )
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleToggleFavorite = (productId: string) => {
    setFavorites((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const navigateToStore = () => {
    if (window.location.pathname !== '/' || window.location.search.includes('admin=')) {
      window.history.pushState({}, '', '/');
    }
    setIsAdminRoute(false);
  };

  const handleOwnerSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const user = await signInOwnerWithGoogle();
      const allowed = await checkIsAdminUser(user);
      setCurrentUser(user);
      setIsAuthorizedAdmin(allowed);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setAuthError('No se pudo completar el inicio de sesión con Google. Intenta de nuevo.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleOwnerPasswordSignIn = async (username: string, password: string) => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const user = await signInOwnerWithUsername(username, password);
      const allowed = await checkIsAdminUser(user);
      setCurrentUser(user);
      setIsAuthorizedAdmin(allowed);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      console.error('Password Sign-In failed:', code, err);
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Primero activa "Correo electrónico/Contraseña" en Firebase Console → Authentication → Sign-in method.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        setAuthError('Usuario o contraseña incorrectos.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Demasiados intentos. Espera un momento e intenta de nuevo.');
      } else {
        setAuthError('No se pudo iniciar sesión. Verifica tus datos o entra con Google.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleOwnerSignOut = async () => {
    await signOutOwner();
    setCurrentUser(null);
    setIsAuthorizedAdmin(false);
    setAuthError(null);
  };

  const handleSeedCatalog = async () => {
    if (!isAuthorizedAdmin || isSyncingCatalog) return;
    setIsSyncingCatalog(true);
    try {
      const count = await seedCatalogToFirestore(products);
      setIsCloudSynced(true);
      showToast(`${count} productos sincronizados con Firebase`);
    } catch {
      showToast('No se pudo subir el catálogo a Firebase. Verifica tu sesión.');
    } finally {
      setIsSyncingCatalog(false);
    }
  };

  // Inventory CRUD Handlers (Firebase Firestore, Owner-only)
  const handleAddProduct = async (newProduct: Product) => {
    if (!isAuthorizedAdmin) return;
    if (!isCloudSynced) {
      showToast('Primero sube el catálogo inicial a Firebase');
      return;
    }
    const saved = await createProductInFirestore(newProduct);
    setProducts((prev) => [saved, ...prev]);
    showToast(`${saved.name} guardado en Firebase`);
  };

  const handleUpdateProduct = async (updated: Product) => {
    if (!isAuthorizedAdmin) return;
    if (!isCloudSynced) {
      showToast('Primero sube el catálogo inicial a Firebase');
      return;
    }
    const saved = await updateProductInFirestore(updated);
    setProducts((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
    if (selectedProduct?.id === saved.id) {
      setSelectedProduct(saved);
    }
    showToast('Producto actualizado en Firebase');
  };

  const handleQuickStockChange = async (product: Product, nextStock: number) => {
    if (!isAuthorizedAdmin) return;
    if (!isCloudSynced) {
      showToast('Primero sube el catálogo inicial a Firebase');
      return;
    }
    const savedStock = await updateProductStockInFirestore(product.id, nextStock);
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock: savedStock } : p))
    );
    if (selectedProduct?.id === product.id) {
      setSelectedProduct({ ...selectedProduct, stock: savedStock });
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!isAuthorizedAdmin) return;
    if (!isCloudSynced) {
      showToast('Primero sube el catálogo inicial a Firebase');
      return;
    }
    await deleteProductInFirestore(productId);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setFavorites((prev) => prev.filter((id) => id !== productId));
    if (selectedProduct?.id === productId) {
      setSelectedProduct(null);
    }
    showToast('Producto eliminado de Firebase');
  };

  const handleResetCatalog = async () => {
    if (!isAuthorizedAdmin || isSyncingCatalog) return;
    setIsSyncingCatalog(true);
    try {
      await seedCatalogToFirestore(INITIAL_PRODUCTS);
      setProducts(INITIAL_PRODUCTS);
      setIsCloudSynced(true);
      showToast('Catálogo inicial restablecido en Firebase');
    } finally {
      setIsSyncingCatalog(false);
    }
  };

  const scrollToCatalog = (category?: CategoryId) => {
    if (category) {
      setActiveCategory(category);
      setShowFavoritesOnly(false);
      setVisibleLimit(pageSize);
    }
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, direction: 'left' | 'right') => {
    if (!ref.current) return;
    const distance = direction === 'left' ? -320 : 320;
    ref.current.scrollBy({ left: distance, behavior: 'smooth' });
  };

  const pauseBestSellersTemporarily = (ms = 2200) => {
    bestSellersPausedRef.current = true;
    if (bestSellersResumeTimerRef.current !== null) {
      window.clearTimeout(bestSellersResumeTimerRef.current);
    }
    bestSellersResumeTimerRef.current = window.setTimeout(() => {
      bestSellersPausedRef.current = false;
    }, ms);
  };

  const scrollBestSellers = (direction: 'left' | 'right') => {
    const el = bestSellersScrollRef.current;
    if (!el) return;
    const halfWidth = el.scrollWidth / 2;
    if (direction === 'left' && el.scrollLeft < 320 && halfWidth > 0) {
      el.scrollLeft += halfWidth;
    } else if (direction === 'right' && el.scrollLeft + 320 >= halfWidth && halfWidth > 0) {
      el.scrollLeft -= halfWidth;
    }
    pauseBestSellersTemporarily(2200);
    el.scrollBy({ left: direction === 'left' ? -320 : 320, behavior: 'smooth' });
  };

  const activeSlide = HERO_SLIDES[heroIndex];
  const activeSpotlight = spotlightProducts[spotlightIndex % spotlightProducts.length] || products[0];

  const directWhatsAppConsultUrl = `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${encodeURIComponent(
    'Hola Grey Beauty! Me gustaría consultar disponibilidad y recibir asesoría sobre sus productos.'
  )}`;

  if (isAdminRoute) {
    if (!authReady || !isAuthorizedAdmin) {
      return (
        <OwnerAuthGate
          authReady={authReady}
          user={currentUser}
          isAuthorized={isAuthorizedAdmin}
          authError={authError}
          isSigningIn={isSigningIn}
          onSignIn={() => void handleOwnerSignIn()}
          onPasswordSignIn={(username, password) =>
            void handleOwnerPasswordSignIn(username, password)
          }
          onSignOut={() => void handleOwnerSignOut()}
          onBackToStore={navigateToStore}
        />
      );
    }

    return (
      <>
        <InventoryPanel
          isOpen
          products={products}
          ownerEmail={currentUser?.email}
          isCloudSynced={isCloudSynced}
          isSyncing={isSyncingCatalog}
          onClose={navigateToStore}
          onSignOut={() => void handleOwnerSignOut()}
          onSeedCatalog={handleSeedCatalog}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleUpdateProduct}
          onQuickStockChange={handleQuickStockChange}
          onDeleteProduct={handleDeleteProduct}
          onResetCatalog={handleResetCatalog}
        />
        {toastMessage && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-xl bg-[#5A2638] px-4 py-3 text-xs font-medium text-white shadow-xl">
            <Sparkles className="h-4 w-4 text-[#F2CFD9] shrink-0" />
            <span className="truncate">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FCF9FA] text-[#2D2226]">
      {/* 1. Compact Sticky Top Bar + Search & Category Layer */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EFE6E9]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand Title */}
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              setActiveCategory('todos');
              setShowFavoritesOnly(false);
              setSearchQuery('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-serif text-[21px] sm:text-[28px] font-bold tracking-tight text-[#6A3548] whitespace-nowrap shrink-0"
          >
            Grey Beauty<span className="text-[#B07A8B]">.</span>
          </a>

          {/* Zone 2: Desktop Search Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              scrollToCatalog();
            }}
            className="hidden md:flex flex-1 max-w-md items-center"
          >
            <div className="relative flex w-full items-center">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar Medicube, Tree Hut, Velas, Splash..."
                className="w-full h-10 rounded-l-md border border-r-0 border-[#E6D1D8] bg-[#FCF9FA] pl-3.5 pr-8 text-sm text-[#6A3548] placeholder:text-[#A57E8B] focus:border-[#9A6B78] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-12 text-[#8C6E78] hover:text-[#6A3548]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Buscar productos"
                className="flex h-10 w-11 shrink-0 items-center justify-center rounded-r-md bg-[#9A6B78] text-white hover:bg-[#825461] transition-colors"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
          </form>

          {/* Zone 3: Primary Actions (Favoritos + Carrito) */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowFavoritesOnly((prev) => !prev);
                catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              aria-label="Filtrar favoritos"
              className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                showFavoritesOnly
                  ? 'bg-[#F5EBEF] text-[#A24663]'
                  : 'text-[#7C4256] hover:bg-[#F7EEF1]'
              }`}
            >
              <Heart className={`h-5 w-5 ${showFavoritesOnly ? 'fill-[#A24663]' : ''}`} />
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#9A6B78] px-1 text-[10px] font-bold text-white tabular-nums">
                {favorites.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Abrir carrito de compras"
              className="relative flex h-10 items-center gap-2 rounded-full bg-[#F7EEF1] px-3 sm:px-3.5 text-[#6A3548] hover:bg-[#EFE0E6] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4 text-[#7C4256]" />
              <span className="text-xs font-semibold tabular-nums">{totalCartItems}</span>
            </button>
          </div>
        </div>

        {/* Category Links Row */}
        <nav aria-label="Categorías de productos" className="border-t border-[#F4ECEF] bg-white">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-start xl:justify-center gap-4 sm:gap-5 xl:gap-6 overflow-x-auto no-scrollbar py-2.5">
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id && !showFavoritesOnly;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => scrollToCatalog(cat.id)}
                  className={`text-[11px] font-semibold tracking-wider whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#8C4D62] text-[#6A3548]'
                      : 'border-transparent text-[#8B6270] hover:text-[#6A3548]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Mobile Search Bar */}
      <div className="md:hidden bg-white px-3 py-2.5 border-b border-[#EFE6E9]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            scrollToCatalog();
          }}
          className="flex items-center"
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar Medicube, Tree Hut, Velas, Splash..."
            className="w-full h-10 rounded-l-md border border-r-0 border-[#E6D1D8] bg-[#FCF9FA] px-3 text-sm text-[#6A3548] placeholder:text-[#A57E8B] focus:border-[#9A6B78] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Buscar"
            className="flex h-10 w-11 shrink-0 items-center justify-center rounded-r-md bg-[#9A6B78] text-white"
          >
            <Search className="h-4 w-4" />
          </button>
        </form>
      </div>

      <main id="inicio" className="flex-1">
        {/* 3. Storefront Hero Carousel — Stacked Unobstructed Mobile + Full-Bleed Reference Desktop */}
        <section className="max-w-[1440px] mx-auto px-3 sm:px-5 pt-2.5 sm:pt-4">
          <div
            onTouchStart={(e) => {
              heroTouchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (heroTouchStartX.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? heroTouchStartX.current;
              const delta = endX - heroTouchStartX.current;
              heroTouchStartX.current = null;
              if (Math.abs(delta) > 45) {
                if (delta < 0) {
                  setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
                } else {
                  setHeroIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
                }
              }
            }}
            className={`relative w-full rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_14px_38px_rgba(106,53,72,0.08)] min-h-[490px] sm:min-h-0 flex flex-col justify-between sm:block sm:h-[480px] lg:h-[580px] ${
              activeSlide.id === 'slide-vs'
                ? 'bg-gradient-to-b from-[#FBF2F4] via-[#F2E0E7] to-[#EBD3DC]'
                : activeSlide.id === 'slide-velas'
                ? 'bg-gradient-to-b from-[#FAF0F2] via-[#F0DDE3] to-[#E8CFD8]'
                : 'bg-gradient-to-b from-[#FBF2F5] via-[#F3E1E8] to-[#ECD5DE]'
            }`}
          >
            {/* Mobile: clean continuous top text (no divider box) / Desktop: floating left overlay */}
            <div className="relative z-10 flex flex-col items-center text-center px-5 pt-7 pb-0 sm:absolute sm:inset-0 sm:flex-row sm:items-center sm:text-left sm:px-14 sm:py-0 lg:px-20">
              {/* Mobile-only subtle Grey Beauty watermark sitting cleanly behind text */}
              <div
                aria-hidden="true"
                className="sm:hidden pointer-events-none select-none absolute inset-x-0 top-3 flex justify-center overflow-hidden"
              >
                <span
                  className={`font-serif text-[#7A3F54]/[0.055] whitespace-nowrap leading-none ${
                    activeSlide.id === 'slide-vs'
                      ? 'font-medium uppercase tracking-[0.22em] text-[30px]'
                      : 'italic font-semibold tracking-tight text-[56px]'
                  }`}
                >
                  Grey Beauty
                </span>
              </div>

              {/* Slide 1: Skincare */}
              {activeSlide.id === 'slide-skincare' && (
                <div className="relative max-w-xs sm:max-w-md lg:max-w-lg">
                  <p className="text-[10px] sm:text-xs font-semibold tracking-[0.22em] text-[#8A4A60] uppercase">
                    {activeSlide.eyebrow}
                  </p>
                  <h1 className="mt-1.5 sm:mt-2 font-serif text-[30px] sm:text-5xl lg:text-[58px] font-bold text-[#5A2638] leading-[1.06] text-balance drop-shadow-[0_1px_12px_rgba(255,255,255,0.75)]">
                    {activeSlide.title}
                  </h1>
                  <p className="mt-2 sm:mt-3 text-[13px] sm:text-base font-medium text-[#753E51] leading-snug sm:leading-relaxed max-w-[300px] sm:max-w-sm mx-auto sm:mx-0">
                    {activeSlide.subtitle}
                  </p>
                  <div className="mt-4 sm:mt-6">
                    <button
                      type="button"
                      onClick={() => scrollToCatalog(activeSlide.targetCategory)}
                      className="h-10 sm:h-12 px-7 sm:px-8 rounded-full bg-[#6A3548] hover:bg-[#522435] text-white text-xs sm:text-sm font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shadow-md"
                    >
                      {activeSlide.ctaLabel}
                    </button>
                  </div>
                </div>
              )}

              {/* Slide 2: Fragancias & Perfumes */}
              {activeSlide.id === 'slide-vs' && (
                <div className="relative max-w-xs sm:max-w-md lg:max-w-lg">
                  <div className="flex items-center justify-center sm:justify-start gap-2.5">
                    <span className="h-px w-5 sm:w-6 bg-[#8A4A60]" aria-hidden="true" />
                    <p className="text-[10px] sm:text-xs font-semibold tracking-[0.22em] text-[#8A4A60] uppercase">
                      {activeSlide.eyebrow}
                    </p>
                    <span className="sm:hidden h-px w-5 bg-[#8A4A60]" aria-hidden="true" />
                  </div>
                  <h1 className="mt-1.5 sm:mt-2.5 font-serif italic text-[31px] sm:text-5xl lg:text-[58px] font-semibold text-[#5A2638] leading-[1.06] text-balance drop-shadow-[0_1px_12px_rgba(255,255,255,0.75)]">
                    {activeSlide.title}
                  </h1>
                  <p className="mt-2 sm:mt-3 text-[13px] sm:text-base font-medium text-[#753E51] leading-snug sm:leading-relaxed max-w-[300px] sm:max-w-sm mx-auto sm:mx-0">
                    {activeSlide.subtitle}
                  </p>
                  <div className="mt-4 sm:mt-6">
                    <button
                      type="button"
                      onClick={() => scrollToCatalog(activeSlide.targetCategory)}
                      className="h-10 sm:h-12 px-7 sm:px-8 rounded-full bg-white hover:bg-[#FCF6F8] text-[#5A2638] text-xs sm:text-sm font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shadow-md"
                    >
                      {activeSlide.ctaLabel}
                    </button>
                  </div>
                </div>
              )}

              {/* Slide 3: Velas & Hogar */}
              {activeSlide.id === 'slide-velas' && (
                <div className="relative max-w-xs sm:max-w-md lg:max-w-lg">
                  <p className="text-[10px] sm:text-xs font-semibold tracking-[0.24em] text-[#8A4A60] uppercase">
                    {activeSlide.eyebrow}
                  </p>
                  <h1 className="mt-1.5 sm:mt-2 font-serif text-[29px] sm:text-5xl lg:text-[56px] font-bold text-[#522234] leading-[1.06] text-balance drop-shadow-[0_1px_12px_rgba(255,255,255,0.75)]">
                    {activeSlide.title}
                  </h1>
                  <p className="mt-2 sm:mt-3 text-[13px] sm:text-base font-medium text-[#6E364A] leading-snug sm:leading-relaxed max-w-[300px] sm:max-w-sm mx-auto sm:mx-0">
                    {activeSlide.subtitle}
                  </p>
                  <div className="mt-4 sm:mt-6">
                    <button
                      type="button"
                      onClick={() => scrollToCatalog(activeSlide.targetCategory)}
                      className="h-10 sm:h-12 px-7 sm:px-8 rounded-full bg-[#7D3F54] hover:bg-[#643042] text-white text-xs sm:text-sm font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shadow-md"
                    >
                      {activeSlide.ctaLabel}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile: seamless tall alpha-masked product stage centered & zoomed large / Desktop: full-bleed background */}
            <div
              className={`relative w-full overflow-hidden sm:static sm:mt-0 sm:aspect-auto sm:h-full sm:[mask-image:none] ${
                activeSlide.id === 'slide-velas'
                  ? '-mt-16 aspect-[5/4] [mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.18)_14%,rgba(0,0,0,0.72)_30%,black_44%,black_100%)]'
                  : '-mt-24 aspect-[1/1] [mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.22)_10%,rgba(0,0,0,0.8)_20%,black_28%,black_100%)]'
              }`}
            >
              <img
                key={activeSlide.id}
                src={activeSlide.image}
                alt={activeSlide.title}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                className={`absolute max-w-none transition-opacity duration-500 sm:inset-0 sm:h-full sm:w-full sm:left-0 sm:right-auto sm:bottom-auto sm:object-cover sm:object-right ${
                  activeSlide.id === 'slide-velas'
                    ? 'w-[175%] h-auto bottom-0 right-0'
                    : activeSlide.id === 'slide-vs'
                    ? 'w-[180%] h-auto bottom-0 right-0'
                    : 'w-[180%] h-auto bottom-0 right-0'
                }`}
              />

              {/* Desktop-only ultra-light left edge fade */}
              <div
                className="hidden sm:block pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(250,238,242,0.82) 0%, rgba(250,238,242,0.48) 38%, rgba(250,238,242,0.0) 60%)',
                }}
              />

              {/* Desktop-only subtle Grey Beauty watermark (never covering products) */}
              <div
                aria-hidden="true"
                className="hidden sm:flex pointer-events-none select-none absolute inset-0 overflow-hidden items-end justify-start pl-10 pb-2"
              >
                <span
                  className={`font-serif text-[#7A3F54]/[0.065] whitespace-nowrap leading-none ${
                    activeSlide.id === 'slide-vs'
                      ? 'font-medium uppercase tracking-[0.26em] text-[64px] lg:text-[82px]'
                      : 'italic font-semibold tracking-tight text-[112px] lg:text-[148px]'
                  }`}
                >
                  Grey Beauty
                </span>
              </div>
            </div>

            <button
              type="button"
              aria-label="Slide anterior"
              onClick={() =>
                setHeroIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
              }
              className="hidden sm:flex z-20 absolute left-4 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/80 text-[#6A3548] hover:bg-white shadow-sm transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Siguiente slide"
              onClick={() => setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length)}
              className="hidden sm:flex z-20 absolute right-4 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/80 text-[#6A3548] hover:bg-white shadow-sm transition-colors"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="z-20 absolute bottom-2.5 sm:bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-1">
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Ir a presentación ${idx + 1}`}
                  onClick={() => setHeroIndex(idx)}
                  className="p-1.5 flex items-center justify-center"
                >
                  <span
                    className={`block h-2 rounded-full transition-all shadow-xs ${
                      idx === heroIndex ? 'w-7 bg-[#6A3548]' : 'w-2 bg-white/90 hover:bg-white'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Section 1: "Más vendidos" */}
        <section className="max-w-7xl mx-auto px-3 sm:px-6 py-10 sm:py-12">
          <div className="flex items-center justify-between mb-6">
            <div className="hidden sm:block w-16" />
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-center text-[#6A3548]">
              Más vendidos
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Desplazar más vendidos a la izquierda"
                onClick={() => scrollBestSellers('left')}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6D1D8] bg-white text-[#7C4256] hover:bg-[#F7EEF1] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Desplazar más vendidos a la derecha"
                onClick={() => scrollBestSellers('right')}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6D1D8] bg-white text-[#7C4256] hover:bg-[#F7EEF1] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={bestSellersScrollRef}
            onMouseEnter={() => {
              bestSellersPausedRef.current = true;
            }}
            onMouseLeave={() => {
              bestSellersPausedRef.current = false;
            }}
            onTouchStart={() => {
              bestSellersPausedRef.current = true;
              if (bestSellersResumeTimerRef.current !== null) {
                window.clearTimeout(bestSellersResumeTimerRef.current);
              }
            }}
            onTouchEnd={() => pauseBestSellersTemporarily(2000)}
            onTouchCancel={() => pauseBestSellersTemporarily(2000)}
            onScroll={(e) => {
              const el = e.currentTarget;
              const halfWidth = el.scrollWidth / 2;
              if (halfWidth <= 0) return;
              if (el.scrollLeft >= halfWidth) {
                el.scrollLeft -= halfWidth;
              }
            }}
            className="flex overflow-x-auto no-scrollbar pb-2"
          >
            {[0, 1].map((copyIdx) => (
              <div
                key={copyIdx}
                aria-hidden={copyIdx === 1}
                className="flex shrink-0 gap-2.5 sm:gap-5 pr-2.5 sm:pr-5"
              >
                {bestSellers.map((product) => (
                  <div
                    key={`${copyIdx}-${product.id}`}
                    className="w-[46vw] sm:w-[220px] lg:w-[238px] shrink-0"
                  >
                    <ProductCard
                      product={product}
                      isFavorite={favorites.includes(product.id)}
                      cartQuantity={cartQtyMap[product.id] || 0}
                      onToggleFavorite={handleToggleFavorite}
                      onAddToCart={handleAddToCart}
                      onOpenDetail={setSelectedProduct}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* 5. 3-Column Tall Editorial Showcase */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            {EDITORIAL_COLLECTIONS.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => scrollToCatalog(col.category)}
                className="group relative aspect-[4/3] sm:aspect-[3/4] w-full overflow-hidden rounded-2xl bg-[#F5EBEF] text-left shadow-sm"
              >
                <img
                  src={col.image}
                  alt={col.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#2D2226]/75 via-[#2D2226]/15 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <p className="text-[11px] font-medium tracking-wider uppercase text-white/85">
                    {col.subtitle}
                  </p>
                  <h3 className="mt-0.5 font-serif text-xl sm:text-2xl font-semibold">
                    {col.title}
                  </h3>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 6. Featured Product Spotlight */}
        {activeSpotlight && (
          <section className="my-8 sm:my-12 bg-gradient-to-b from-[#F7EBF0] via-[#FBF5F7] to-[#F7EBF0] py-10 sm:py-14 px-3 sm:px-6">
            <div className="max-w-5xl mx-auto rounded-2xl bg-white p-4 sm:p-8 shadow-[0_12px_36px_rgba(124,77,94,0.08)] border border-[#EFE3E7]">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold tracking-wider uppercase text-[#8C6E78]">
                  Producto Destacado · {activeSpotlight.brand}
                </span>
                <div className="flex items-center gap-1.5">
                  {spotlightProducts.map((sp, idx) => (
                    <button
                      key={sp.id}
                      type="button"
                      aria-label={`Destacar ${sp.name}`}
                      onClick={() => setSpotlightIndex(idx)}
                      className={`h-2 rounded-full transition-all ${
                        idx === spotlightIndex ? 'w-5 bg-[#2D2226]' : 'w-2 bg-[#DECED4]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-8 items-center">
                <div className="md:col-span-2 flex md:flex-col gap-2.5 order-2 md:order-1 justify-center">
                  {spotlightProducts.map((sp, idx) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSpotlightIndex(idx)}
                      className={`h-16 w-16 sm:h-20 sm:w-20 overflow-hidden rounded-lg border-2 p-1 transition-all bg-white ${
                        idx === spotlightIndex
                          ? 'border-[#9A6B78] scale-105'
                          : 'border-[#F1E6EA] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={sp.image}
                        alt={sp.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </button>
                  ))}
                </div>

                <div className="md:col-span-5 order-1 md:order-2">
                  <div className="aspect-square overflow-hidden rounded-xl bg-white p-3 sm:p-4 border border-[#F5ECEF]">
                    <img
                      src={activeSpotlight.image}
                      alt={activeSpotlight.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  </div>
                </div>

                <div className="md:col-span-5 order-3 space-y-4">
                  <div>
                    <p className="text-xs font-medium text-[#8C6E78]">
                      {activeSpotlight.line} · {activeSpotlight.volume}
                    </p>
                    <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#2D2226] leading-tight">
                      {activeSpotlight.name}
                    </h3>
                  </div>

                  <p className="text-sm leading-relaxed text-[#5E4D53]">
                    {activeSpotlight.fullDescription}
                  </p>

                  <div className="flex items-center justify-between">
                    <p className="text-xl font-bold text-[#9A6B78] tabular-nums">
                      {formatPrice(activeSpotlight.priceUsd)}
                    </p>
                    <span className="text-xs text-[#7D666E] tabular-nums">
                      {activeSpotlight.stock > 0
                        ? `${activeSpotlight.stock} disponibles`
                        : 'Agotado'}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={activeSpotlight.stock <= 0}
                      onClick={() => handleAddToCart(activeSpotlight, 1)}
                      className="h-11 w-full sm:w-auto px-6 rounded-md bg-[#2D2226] hover:bg-[#7C4D5E] disabled:opacity-45 text-white text-xs font-semibold tracking-wider uppercase transition-colors"
                    >
                      {activeSpotlight.stock > 0 ? 'Agregar al carrito' : 'Agotado'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(activeSpotlight)}
                      className="h-11 w-full sm:w-auto px-5 rounded-md border border-[#DFCFD5] text-[#2D2226] hover:bg-[#FCF9FA] text-xs font-semibold tracking-wider uppercase transition-colors"
                    >
                      Ver detalles
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 7. Mid-Page 3-Panel Editorial Banner */}
        <section className="max-w-5xl mx-auto px-3 sm:px-6 my-6 sm:my-10">
          <div className="grid grid-cols-1 md:grid-cols-3 overflow-hidden rounded-2xl border border-[#EFE6E9] bg-[#FDF7F9]">
            <div className="aspect-[4/3] md:aspect-auto md:h-60 overflow-hidden bg-[#F7ECEF]">
              <img
                src="/src/assets/images/panel_vs_bare_vanilla_duo_1798067557833.jpg"
                alt="Dúo Victoria's Secret Bare Vanilla Grey Beauty"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <div className="flex flex-col items-center justify-center p-6 text-center bg-[#FDF4F7]">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[#9A6B78] uppercase">
                STOCK ACTUALIZADO EN TIEMPO REAL
              </p>
              <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#5A2638] text-balance">
                Skincare, Perfumes, Sets & Termos Owala
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#7C4256]">
                Elige tus favoritos directo desde nuestro inventario y coordina tu entrega por WhatsApp.
              </p>
            </div>
            <div className="aspect-[4/3] md:aspect-auto md:h-60 overflow-hidden bg-[#F5EAED]">
              <img
                src="/src/assets/images/panel_bbw_thousand_wishes_candle_1798067558086.jpg"
                alt="Vela 3 Mechas A Thousand Wishes Bath & Body Works"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            </div>
          </div>
        </section>

        {/* 8. Section 2: "Nuestros productos" */}
        <section ref={catalogRef} className="max-w-7xl mx-auto px-3 sm:px-6 py-10 sm:py-12 scroll-mt-28">
          <div className="text-center mb-6">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#2D2226]">
              Nuestros productos
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#7D666E] tabular-nums">
              Mostrando {displayedProducts.length} de {filteredProducts.length} productos disponibles
            </p>

            {/* Centered Category Tabs */}
            <div className="mt-5 flex items-center justify-start lg:justify-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar pb-1">
              {CATEGORIES.map((cat) => {
                const isSelected = activeCategory === cat.id && !showFavoritesOnly;
                const count =
                  cat.id === 'todos'
                    ? products.length
                    : products.filter((p) => p.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setShowFavoritesOnly(false);
                      setVisibleLimit(pageSize);
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#9A6B78] text-white'
                        : 'text-[#6E565F] hover:bg-[#F5EBEF] hover:text-[#2D2226]'
                    }`}
                  >
                    {cat.label} ({count})
                  </button>
                );
              })}
            </div>

            {(showFavoritesOnly || searchQuery.trim() !== '') && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-[#6E565F]">
                {showFavoritesOnly && <span>Mostrando solo favoritos</span>}
                {searchQuery.trim() && <span>Búsqueda: “{searchQuery}”</span>}
                <button
                  type="button"
                  onClick={() => {
                    setShowFavoritesOnly(false);
                    setSearchQuery('');
                    setActiveCategory('todos');
                  }}
                  className="font-semibold text-[#9A6B78] underline hover:text-[#2D2226]"
                >
                  Restablecer filtros
                </button>
              </div>
            )}
          </div>

          {displayedProducts.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
                {displayedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isFavorite={favorites.includes(product.id)}
                    cartQuantity={cartQtyMap[product.id] || 0}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToCart={handleAddToCart}
                    onOpenDetail={setSelectedProduct}
                  />
                ))}
              </div>

              {shouldPaginate && displayedProducts.length < filteredProducts.length && (
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + pageSize)}
                    className="h-11 px-6 rounded-full border border-[#9A6B78] bg-white text-xs font-semibold uppercase tracking-wider text-[#6A3548] hover:bg-[#9A6B78] hover:text-white transition-colors"
                  >
                    Ver más ({Math.min(pageSize, filteredProducts.length - displayedProducts.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredProducts.length)}
                    className="h-11 px-5 rounded-full text-xs font-semibold uppercase tracking-wider text-[#7C4256] hover:text-[#5A2638] underline"
                  >
                    Ver todos ({filteredProducts.length})
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-[#EFE6E9] bg-white py-14 px-6 text-center">
              <p className="font-serif text-xl font-semibold text-[#2D2226]">
                No encontramos productos con ese filtro
              </p>
              <p className="mt-1.5 text-sm text-[#7D666E]">
                Prueba otra palabra clave o explora todo el inventario de Grey Beauty.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('todos');
                  setSearchQuery('');
                  setShowFavoritesOnly(false);
                }}
                className="mt-5 h-10 px-5 rounded-lg bg-[#9A6B78] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#825461] transition-colors"
              >
                Ver todo el catálogo
              </button>
            </div>
          )}
        </section>

        {/* 9. Full-Width Lifestyle Banner — Stacked on Mobile, Seamless Right-Anchored on Desktop */}
        <section className="max-w-6xl mx-auto px-3 sm:px-6 my-4 sm:my-8">
          <div className="relative overflow-hidden rounded-2xl bg-[#5C3D46] text-white flex flex-col sm:flex-row sm:items-center sm:min-h-[300px] md:min-h-[340px]">
            {/* Matching studio backdrop gradient so top/bottom (mobile) & left/right (desktop) blend seamlessly */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#66454E] via-[#5C3D46] to-[#4E303A] sm:to-[#8B6B66]" />

            {/* Mobile: photo on top with full headroom & smooth bottom fade into text / Desktop: seamless right-anchored full-height image */}
            <div className="relative order-1 sm:order-2 w-full aspect-[10/9] overflow-hidden sm:static sm:aspect-auto sm:h-auto [mask-image:linear-gradient(to_bottom,black_0%,black_66%,rgba(0,0,0,0.65)_80%,rgba(0,0,0,0.18)_92%,transparent_100%)] sm:[mask-image:none]">
              <img
                src="/src/assets/images/banner_medicube_ritual_1798067319330.jpg"
                alt="Rutina skincare Medicube en Grey Beauty"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute top-0 right-0 w-[180%] h-auto max-w-none sm:inset-y-0 sm:top-auto sm:left-auto sm:right-0 sm:h-full sm:w-auto sm:max-w-[78%] sm:object-contain sm:[mask-image:linear-gradient(to_right,transparent_0%,black_30%,black_100%)]"
              />
              {/* Desktop subtle contrast scrim */}
              <div className="hidden sm:block pointer-events-none absolute inset-0 bg-gradient-to-r from-[#4B2D37]/45 via-transparent to-transparent" />
            </div>

            {/* Text Content */}
            <div className="relative z-10 order-2 sm:order-1 -mt-10 sm:mt-0 flex flex-col justify-center items-center text-center sm:items-start sm:text-left px-6 pt-2 pb-8 sm:px-12 sm:py-8 max-w-xl mx-auto sm:mx-0">
              <p className="text-[10px] sm:text-xs font-semibold tracking-[0.2em] text-[#F4D8E2] uppercase">
                ASESORÍA PERSONALIZADA · GREY BEAUTY
              </p>
              <h2 className="mt-1.5 font-serif text-2xl sm:text-4xl font-semibold leading-tight text-balance">
                ¿Quieres armar tu set de regalo o rutina?
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-white/90">
                Escríbenos directo por WhatsApp para combinar tu crema, splash, vela y skincare favorito.
              </p>
              <div className="mt-4">
                <a
                  href={directWhatsAppConsultUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold tracking-wider text-[#5A2638] uppercase hover:bg-[#F7EEF1] transition-colors shadow-sm"
                >
                  <MessageCircle className="h-4 w-4 text-[#25A25A]" />
                  <span>Asesoría por WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 10. Section 3: "Recientemente añadidos" */}
        <section className="max-w-7xl mx-auto px-3 sm:px-6 py-10 sm:py-12">
          <div className="flex items-center justify-between mb-6">
            <div className="hidden sm:block w-16" />
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-center text-[#2D2226]">
              Recientemente añadidos
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Desplazar novedades a la izquierda"
                onClick={() => scrollRow(newArrivalsScrollRef, 'left')}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6D7DC] bg-white text-[#5E4D53] hover:bg-[#F7EEF1] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Desplazar novedades a la derecha"
                onClick={() => scrollRow(newArrivalsScrollRef, 'right')}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6D7DC] bg-white text-[#5E4D53] hover:bg-[#F7EEF1] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={newArrivalsScrollRef}
            className="flex gap-2.5 sm:gap-5 overflow-x-auto no-scrollbar scroll-smooth pb-2 snap-x snap-mandatory"
          >
            {newArrivals.map((product) => (
              <div
                key={product.id}
                className="w-[46%] sm:w-[31%] lg:w-[19%] shrink-0 snap-start"
              >
                <ProductCard
                  product={product}
                  isFavorite={favorites.includes(product.id)}
                  cartQuantity={cartQtyMap[product.id] || 0}
                  showRating
                  onToggleFavorite={handleToggleFavorite}
                  onAddToCart={handleAddToCart}
                  onOpenDetail={setSelectedProduct}
                />
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* 11. Clean Footer */}
      <footer className="bg-[#EFE5E8] border-t border-[#E3D4D9] text-[#524348]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-9 pb-8 text-center">
          <div className="flex items-center justify-center gap-5 text-[#7C4D5E]">
            <a
              href={directWhatsAppConsultUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp Grey Beauty"
              className="hover:text-[#2D2226] transition-colors"
            >
              <MessageCircle className="h-5 w-5" />
            </a>
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Instagram Oficial',
                  body: `Síguenos en ${STORE_CONFIG.instagramHandle} para ver novedades en splash, velas y skincare.`,
                })
              }
              aria-label="Instagram Grey Beauty"
              className="hover:text-[#2D2226] transition-colors"
            >
              <Instagram className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setInfoModal({
                  title: 'Contacto Directo',
                  body: `Escríbenos a ${STORE_CONFIG.email} o por WhatsApp para asesoría personalizada.`,
                })
              }
              aria-label="Correo Grey Beauty"
              className="hover:text-[#2D2226] transition-colors"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-center">
            <div className="space-y-1.5">
              <h4 className="font-bold tracking-wider text-[#2D2226] uppercase mb-2">
                Servicios para ti
              </h4>
              <button
                type="button"
                onClick={() =>
                  setInfoModal({
                    title: 'Envíos y Entregas',
                    body: 'Realizamos entregas personales y envíos nacionales asegurados. El costo del envío se coordina según tu zona al confirmar por WhatsApp.',
                  })
                }
                className="block w-full hover:text-[#2D2226]"
              >
                Envíos y entregas
              </button>
              <button
                type="button"
                onClick={() =>
                  setInfoModal({
                    title: 'Productos 100% Originales',
                    body: 'Todos nuestros productos Medicube, Tree Hut, Victoria’s Secret y Bath & Body Works son 100% originales.',
                  })
                }
                className="block w-full hover:text-[#2D2226]"
              >
                Garantía de originalidad
              </button>
              <a
                href={directWhatsAppConsultUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full hover:text-[#2D2226]"
              >
                Contáctanos por WhatsApp
              </a>
            </div>

            <div className="space-y-1.5">
              <h4 className="font-bold tracking-wider text-[#2D2226] uppercase mb-2">
                Tu compra
              </h4>
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="block w-full hover:text-[#2D2226]"
              >
                Ver carrito de compras ({totalCartItems})
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFavoritesOnly(true);
                  catalogRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="block w-full hover:text-[#2D2226]"
              >
                Mis favoritos ({favorites.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  setInfoModal({
                    title: 'Métodos de Pago',
                    body: 'Aceptamos Pago Móvil, Zelle, Transferencia bancaria y Efectivo al momento de coordinar tu pedido vía WhatsApp.',
                  })
                }
                className="block w-full hover:text-[#2D2226]"
              >
                Métodos de pago
              </button>
            </div>

            <div className="space-y-1.5">
              <h4 className="font-bold tracking-wider text-[#2D2226] uppercase mb-2">
                Explorar
              </h4>
              <button
                type="button"
                onClick={() => scrollToCatalog('todos')}
                className="block w-full hover:text-[#2D2226]"
              >
                Catálogo completo
              </button>
              <button
                type="button"
                onClick={() => scrollToCatalog('productos')}
                className="block w-full hover:text-[#2D2226]"
              >
                Skincare y cuerpo
              </button>
              <button
                type="button"
                onClick={() => scrollToCatalog('perfumes')}
                className="block w-full hover:text-[#2D2226]"
              >
                Perfumes y splash
              </button>
            </div>
          </div>
        </div>

        <div className="bg-[#9A6B78] py-2.5 px-4 text-center text-[11px] text-white">
          Copyright © 2026 Grey Beauty. Todos los derechos reservados.
        </div>
      </footer>

      {/* Quick Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 sm:left-6 sm:translate-x-0 sm:bottom-6 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-xl bg-[#5A2638] px-4 py-3 text-xs font-medium text-white shadow-xl">
          <Sparkles className="h-4 w-4 text-[#F2CFD9] shrink-0" />
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="ml-1 font-semibold text-[#F4CAD7] underline whitespace-nowrap shrink-0"
          >
            Ver carrito
          </button>
        </div>
      )}

      {/* Mobile-only Scroll To Top Arrow Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Volver arriba"
          className="sm:hidden fixed bottom-[calc(max(1rem,env(safe-area-inset-bottom))+3.75rem)] right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#E6D1D8] bg-white/95 backdrop-blur-sm text-[#6A3548] shadow-md active:scale-95 transition-all"
        >
          <ChevronUp className="h-5 w-5" />
        </button>
      )}

      {/* Floating WhatsApp Action Button */}
      <a
        href={directWhatsAppConsultUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chatear por WhatsApp con Grey Beauty"
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 flex h-12 w-12 sm:h-13 sm:w-13 items-center justify-center rounded-full bg-[#25A25A] text-white shadow-lg hover:bg-[#1E8A4B] hover:scale-105 transition-all"
      >
        <MessageCircle className="h-6 w-6" />
      </a>

      {/* Product Detail Modal */}
      <ProductModal
        product={selectedProduct}
        isFavorite={selectedProduct ? favorites.includes(selectedProduct.id) : false}
        cartQuantity={selectedProduct ? cartQtyMap[selectedProduct.id] || 0 : 0}
        onClose={() => setSelectedProduct(null)}
        onToggleFavorite={handleToggleFavorite}
        onAddToCart={handleAddToCart}
      />

      {/* Slide-Over Cart & WhatsApp Checkout Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
      />

      {/* Store Info Modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2226]/45 backdrop-blur-xs p-4"
          onClick={() => setInfoModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-[#EFE6E9]"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif text-2xl font-semibold text-[#2D2226]">
                {infoModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Cerrar ventana"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#5E4D53] hover:bg-[#F7EEF1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[#524348]">{infoModal.body}</p>
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="mt-5 w-full h-10 rounded-lg bg-[#9A6B78] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#825461] transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
