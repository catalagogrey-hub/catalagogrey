import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Search,
  Pencil,
  Trash2,
  RotateCcw,
  Check,
  Upload,
  Package,
  LogOut,
  CloudUpload,
  Loader2,
} from 'lucide-react';
import { CategoryId, Product } from '../types/shop';
import { CATEGORIES, STUDIO_IMAGE_PRESETS } from '../data/greyBeautyCatalog';
import { formatPrice } from './ProductCard';

const MAX_DATA_URL_LENGTH = 190000;

interface InventoryPanelProps {
  isOpen: boolean;
  products: Product[];
  ownerEmail?: string | null;
  isCloudSynced?: boolean;
  isSyncing?: boolean;
  onClose: () => void;
  onSignOut?: () => void;
  onSeedCatalog?: () => Promise<void> | void;
  onAddProduct: (product: Product) => Promise<void> | void;
  onUpdateProduct: (product: Product) => Promise<void> | void;
  onQuickStockChange?: (product: Product, nextStock: number) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onResetCatalog: () => Promise<void> | void;
}

type StockFilter = 'all' | 'in-stock' | 'low' | 'out';

interface ProductFormState {
  name: string;
  brand: string;
  line: string;
  category: Exclude<CategoryId, 'todos'>;
  priceUsd: string;
  stock: string;
  volume: string;
  image: string;
  shortDescription: string;
  isBestSeller: boolean;
  isNewArrival: boolean;
}

const DEFAULT_FORM: ProductFormState = {
  name: '',
  brand: 'Bath & Body Works',
  line: 'Colección Grey Beauty',
  category: 'productos',
  priceUsd: '16.00',
  stock: '1',
  volume: '236 ml',
  image: STUDIO_IMAGE_PRESETS[0].url,
  shortDescription: '',
  isBestSeller: false,
  isNewArrival: true,
};

export const InventoryPanel: React.FC<InventoryPanelProps> = ({
  isOpen,
  products,
  ownerEmail,
  isCloudSynced = true,
  isSyncing = false,
  onClose,
  onSignOut,
  onSeedCatalog,
  onAddProduct,
  onUpdateProduct,
  onQuickStockChange,
  onDeleteProduct,
  onResetCatalog,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId>('todos');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(DEFAULT_FORM);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const stats = useMemo(() => {
    const totalProducts = products.length;
    const totalUnits = products.reduce((sum, p) => sum + p.stock, 0);
    const lowStock = products.filter((p) => p.stock === 1).length;
    const outOfStock = products.filter((p) => p.stock <= 0).length;
    return { totalProducts, totalUnits, lowStock, outOfStock };
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== 'todos' && p.category !== categoryFilter) return false;
      if (stockFilter === 'in-stock' && p.stock <= 0) return false;
      if (stockFilter === 'low' && p.stock !== 1) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.line.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, categoryFilter, stockFilter, search]);

  if (!isOpen) return null;

  const openNewForm = () => {
    setEditingProduct(null);
    setImageError(null);
    setForm(DEFAULT_FORM);
    setIsFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    setEditingProduct(product);
    setImageError(null);
    setForm({
      name: product.name,
      brand: product.brand,
      line: product.line,
      category: product.category,
      priceUsd: product.priceUsd.toFixed(2),
      stock: String(product.stock),
      volume: product.volume,
      image: product.image,
      shortDescription: product.shortDescription,
      isBestSeller: Boolean(product.isBestSeller),
      isNewArrival: Boolean(product.isNewArrival),
    });
    setIsFormOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);

    const reader = new FileReader();
    reader.onerror = () => {
      setImageError('No se pudo leer la imagen seleccionada.');
    };
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onerror = () => {
        setImageError('Formato de imagen no válido.');
      };
      img.onload = () => {
        const maxSide = 600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setImageError('No se pudo optimizar la imagen.');
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let compressed = canvas.toDataURL('image/jpeg', 0.78);
        if (compressed.length > MAX_DATA_URL_LENGTH) {
          compressed = canvas.toDataURL('image/jpeg', 0.6);
        }
        if (compressed.length > MAX_DATA_URL_LENGTH) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.max(1, Math.round(width * 0.7));
          smallCanvas.height = Math.max(1, Math.round(height * 0.7));
          const smallCtx = smallCanvas.getContext('2d');
          if (smallCtx) {
            smallCtx.fillStyle = '#FFFFFF';
            smallCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
            smallCtx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
            compressed = smallCanvas.toDataURL('image/jpeg', 0.58);
          }
        }
        if (compressed.length > 240000) {
          setImageError('La imagen sigue siendo muy pesada. Prueba una foto más pequeña.');
          return;
        }
        setForm((prev) => ({ ...prev, image: compressed }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    if (!cleanName || isSaving) return;

    const parsedPrice = Math.max(0.5, parseFloat(form.priceUsd) || 10);
    const parsedStock = Math.max(0, parseInt(form.stock, 10) || 0);

    const payload: Product = editingProduct
      ? {
          ...editingProduct,
          name: cleanName.toUpperCase(),
          brand: form.brand.trim() || 'Grey Beauty',
          line: form.line.trim() || 'Colección',
          category: form.category,
          priceUsd: parsedPrice,
          stock: parsedStock,
          volume: form.volume.trim() || 'Unidad',
          image: form.image.trim() || STUDIO_IMAGE_PRESETS[0].url,
          shortDescription:
            form.shortDescription.trim() ||
            `${cleanName} disponible en Grey Beauty.`,
          fullDescription:
            form.shortDescription.trim() ||
            editingProduct.fullDescription ||
            `${cleanName} original disponible en Grey Beauty.`,
          isBestSeller: form.isBestSeller,
          isNewArrival: form.isNewArrival,
        }
      : {
          id: `custom-${Date.now()}`,
          name: cleanName.toUpperCase(),
          brand: form.brand.trim() || 'Grey Beauty',
          line: form.line.trim() || 'Nueva Colección',
          category: form.category,
          priceUsd: parsedPrice,
          stock: parsedStock,
          volume: form.volume.trim() || 'Unidad',
          image: form.image.trim() || STUDIO_IMAGE_PRESETS[0].url,
          shortDescription:
            form.shortDescription.trim() ||
            `${cleanName} original disponible en Grey Beauty.`,
          fullDescription:
            form.shortDescription.trim() ||
            `${cleanName} disponible para entrega inmediata y envíos nacionales en Grey Beauty.`,
          keyIngredients: ['Producto original seleccionado'],
          skinTypes: 'Todo tipo de piel / Uso diario',
          routineStep: 'Catálogo Grey Beauty',
          rating: 5.0,
          isBestSeller: form.isBestSeller,
          isNewArrival: form.isNewArrival,
        };

    setIsSaving(true);
    try {
      if (editingProduct) {
        await onUpdateProduct(payload);
      } else {
        await onAddProduct(payload);
      }
      setIsFormOpen(false);
      setEditingProduct(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickStockChange = (product: Product, delta: number) => {
    const nextStock = Math.max(0, product.stock + delta);
    if (onQuickStockChange) {
      void onQuickStockChange(product, nextStock);
      return;
    }
    void onUpdateProduct({ ...product, stock: nextStock });
  };

  const getCategoryLabel = (catId: string) =>
    CATEGORIES.find((c) => c.id === catId)?.shortLabel || catId;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#FCF9FA] text-[#2D2226]"
      role="dialog"
      aria-modal="true"
      aria-label="Panel de Inventario Grey Beauty"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#EFE6E9] bg-white px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EBEF] text-[#7C4D5E]">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#2D2226] leading-none">
                Inventario Grey Beauty
              </h2>
              <p className="mt-1 text-xs text-[#7D666E]">
                {ownerEmail
                  ? `Sesión de dueña: ${ownerEmail}`
                  : 'Añade, edita precios, ajusta stock o elimina productos en Firebase'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openNewForm}
              className="h-10 px-4 rounded-lg bg-[#9A6B78] hover:bg-[#825461] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Añadir producto</span>
            </button>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Cerrar sesión"
                className="flex h-10 px-3 items-center gap-1.5 rounded-lg border border-[#E2D3D8] bg-white text-xs font-semibold text-[#6A3548] hover:bg-[#F7EEF1] transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de inventario"
              className="flex h-10 px-3 items-center gap-1.5 rounded-lg border border-[#E2D3D8] bg-white text-xs font-semibold text-[#5E4D53] hover:bg-[#F7EEF1] transition-colors"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Volver a tienda</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-5">
          {!isCloudSynced && onSeedCatalog && (
            <div className="rounded-xl border border-[#EBCBD5] bg-[#FDF2F6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#5A2638]">
                  Tu catálogo aún no está subido a Firebase
                </p>
                <p className="mt-0.5 text-xs text-[#7C4256]">
                  Sube los {products.length} productos iniciales una sola vez para editar precios y stock desde cualquier dispositivo.
                </p>
              </div>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void onSeedCatalog()}
                className="h-10 px-4 rounded-lg bg-[#6A3548] hover:bg-[#522435] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                {isSyncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CloudUpload className="h-4 w-4" />
                )}
                <span>{isSyncing ? 'Subiendo...' : `Subir catálogo a Firebase (${products.length})`}</span>
              </button>
            </div>
          )}

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#EFE6E9] bg-white p-3.5">
              <p className="text-[11px] font-medium text-[#8C6E78] uppercase tracking-wider">
                Productos distintos
              </p>
              <p className="mt-1 text-2xl font-bold text-[#2D2226] tabular-nums">
                {stats.totalProducts}
              </p>
            </div>
            <div className="rounded-xl border border-[#EFE6E9] bg-white p-3.5">
              <p className="text-[11px] font-medium text-[#8C6E78] uppercase tracking-wider">
                Unidades totales
              </p>
              <p className="mt-1 text-2xl font-bold text-[#7C4D5E] tabular-nums">
                {stats.totalUnits}
              </p>
            </div>
            <div className="rounded-xl border border-[#EFE6E9] bg-white p-3.5">
              <p className="text-[11px] font-medium text-[#8C6E78] uppercase tracking-wider">
                Última unidad (1)
              </p>
              <p className="mt-1 text-2xl font-bold text-[#B07D4F] tabular-nums">
                {stats.lowStock}
              </p>
            </div>
            <div className="rounded-xl border border-[#EFE6E9] bg-white p-3.5">
              <p className="text-[11px] font-medium text-[#8C6E78] uppercase tracking-wider">
                Agotados (0)
              </p>
              <p className="mt-1 text-2xl font-bold text-[#B4536F] tabular-nums">
                {stats.outOfStock}
              </p>
            </div>
          </div>

          {/* Search & Filters Toolbar */}
          <div className="rounded-xl border border-[#EFE6E9] bg-white p-3.5 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9E8790]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por nombre, marca o aroma..."
                  className="w-full h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] pl-9 pr-3 text-sm text-[#2D2226] placeholder:text-[#9E8790] focus:border-[#9A6B78] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filtrar por categoría"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as CategoryId)}
                  className="h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-xs font-medium text-[#2D2226] focus:border-[#9A6B78] focus:outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por estado de stock"
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value as StockFilter)}
                  className="h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-xs font-medium text-[#2D2226] focus:border-[#9A6B78] focus:outline-none"
                >
                  <option value="all">Todo el stock</option>
                  <option value="in-stock">Disponibles (&gt; 0)</option>
                  <option value="low">Última unidad (1)</option>
                  <option value="out">Agotados (0)</option>
                </select>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="h-10 px-3 rounded-lg border border-[#E2D3D8] text-xs font-medium text-[#6E565F] hover:bg-[#F7EEF1] inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restablecer</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onResetCatalog();
                        setConfirmReset(false);
                      }}
                      className="h-10 px-3 rounded-lg bg-[#B4536F] text-white text-xs font-semibold"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="h-10 px-3 rounded-lg border border-[#E2D3D8] text-xs font-medium text-[#5E4D53]"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            </div>

            <p className="text-xs text-[#7D666E] tabular-nums">
              Mostrando {filtered.length} de {products.length} productos
            </p>
          </div>

          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:hidden">
            {filtered.map((product) => (
              <div
                key={product.id}
                className="flex gap-3 rounded-xl border border-[#EFE6E9] bg-white p-3"
              >
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 shrink-0 rounded-lg bg-[#F9F3F5] object-cover"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-[#8C6E78] uppercase">
                      <span className="truncate">{product.brand}</span>
                      <span className="shrink-0">{getCategoryLabel(product.category)}</span>
                    </div>
                    <h3 className="mt-0.5 text-xs font-bold text-[#2D2226] line-clamp-2">
                      {product.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-semibold text-[#7C4D5E] tabular-nums">
                      {formatPrice(product.priceUsd)}
                    </p>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    {/* Quick Stock Stepper */}
                    <div className="flex items-center rounded-md border border-[#E2D3D8] bg-[#FCF9FA] h-9">
                      <button
                        type="button"
                        aria-label="Restar stock"
                        onClick={() => handleQuickStockChange(product, -1)}
                        className="flex h-full w-8 items-center justify-center text-[#5E4D53]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span
                        className={`w-7 text-center text-xs font-bold tabular-nums ${
                          product.stock <= 0 ? 'text-[#B4536F]' : 'text-[#2D2226]'
                        }`}
                      >
                        {product.stock}
                      </span>
                      <button
                        type="button"
                        aria-label="Sumar stock"
                        onClick={() => handleQuickStockChange(product, 1)}
                        className="flex h-full w-8 items-center justify-center text-[#5E4D53]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditForm(product)}
                        aria-label={`Editar ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2D3D8] text-[#5E4D53] hover:bg-[#F7EEF1]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {confirmDeleteId === product.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProduct(product.id);
                            setConfirmDeleteId(null);
                          }}
                          className="h-9 px-2.5 rounded-lg bg-[#B4536F] text-white text-[11px] font-semibold"
                        >
                          Borrar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(product.id)}
                          aria-label={`Eliminar ${product.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2D3D8] text-[#9E8790] hover:text-[#B4536F]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-[#EFE6E9] bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFE6E9] bg-[#FAF4F6] text-[11px] font-semibold uppercase tracking-wider text-[#7D666E]">
                  <th className="py-3 px-4">Producto</th>
                  <th className="py-3 px-3">Marca</th>
                  <th className="py-3 px-3">Categoría</th>
                  <th className="py-3 px-3 text-right">Precio</th>
                  <th className="py-3 px-3 text-center">Stock</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4ECEF] text-sm">
                {filtered.map((product) => (
                  <tr key={product.id} className="hover:bg-[#FCF9FA]">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={product.image}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 shrink-0 rounded-lg bg-[#F9F3F5] object-cover"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#2D2226] truncate max-w-xs">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#8C6E78] truncate">{product.volume}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#5E4D53]">{product.brand}</td>
                    <td className="py-2.5 px-3 text-xs text-[#5E4D53]">
                      {getCategoryLabel(product.category)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-[#5E3A47] tabular-nums">
                      {formatPrice(product.priceUsd)}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="mx-auto flex w-fit items-center rounded-md border border-[#E2D3D8] bg-[#FCF9FA] h-8">
                        <button
                          type="button"
                          aria-label="Reducir stock"
                          onClick={() => handleQuickStockChange(product, -1)}
                          className="flex h-full w-7 items-center justify-center text-[#5E4D53] hover:text-[#2D2226]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span
                          className={`w-8 text-center text-xs font-bold tabular-nums ${
                            product.stock <= 0
                              ? 'text-[#B4536F]'
                              : product.stock === 1
                              ? 'text-[#B07D4F]'
                              : 'text-[#2D2226]'
                          }`}
                        >
                          {product.stock}
                        </span>
                        <button
                          type="button"
                          aria-label="Aumentar stock"
                          onClick={() => handleQuickStockChange(product, 1)}
                          className="flex h-full w-7 items-center justify-center text-[#5E4D53] hover:text-[#2D2226]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(product)}
                          className="h-8 px-2.5 rounded-md border border-[#E2D3D8] text-xs font-medium text-[#5E4D53] hover:bg-[#F7EEF1] inline-flex items-center gap-1"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>
                        {confirmDeleteId === product.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteProduct(product.id);
                                setConfirmDeleteId(null);
                              }}
                              className="h-8 px-2.5 rounded-md bg-[#B4536F] text-white text-xs font-semibold"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 px-2 rounded-md border border-[#E2D3D8] text-xs text-[#5E4D53]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            aria-label={`Eliminar ${product.name}`}
                            className="h-8 w-8 rounded-md border border-[#E2D3D8] text-[#9E8790] hover:text-[#B4536F] inline-flex items-center justify-center"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2D2226]/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setIsFormOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 shadow-2xl border border-[#EFE6E9] space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#F3E9ED] pb-3">
              <h3 className="font-serif text-2xl font-semibold text-[#2D2226]">
                {editingProduct ? 'Editar producto' : 'Añadir nuevo producto'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Cerrar formulario"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#5E4D53] hover:bg-[#F7EEF1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                  Nombre del producto *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ej. Crema y Splash Bare Vanilla"
                  className="w-full h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-sm focus:border-[#9A6B78] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                  Marca *
                </label>
                <input
                  type="text"
                  required
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  placeholder="Ej. Medicube, Tree Hut, BBW"
                  className="w-full h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-sm focus:border-[#9A6B78] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                  Categoría *
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as Exclude<CategoryId, 'todos'> })
                  }
                  className="w-full h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-sm focus:border-[#9A6B78] focus:outline-none"
                >
                  {CATEGORIES.filter((c) => c.id !== 'todos').map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                  Precio USD ($) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.5"
                  required
                  value={form.priceUsd}
                  onChange={(e) => setForm({ ...form, priceUsd: e.target.value })}
                  className="w-full h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-sm tabular-nums focus:border-[#9A6B78] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                  Cantidad en Stock *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className="w-full h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-sm tabular-nums focus:border-[#9A6B78] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                  Presentación / Contenido
                </label>
                <input
                  type="text"
                  value={form.volume}
                  onChange={(e) => setForm({ ...form, volume: e.target.value })}
                  placeholder="Ej. 236 ml, 3 mechas, 1 unidad"
                  className="w-full h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-sm focus:border-[#9A6B78] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                  Línea / Tipo
                </label>
                <input
                  type="text"
                  value={form.line}
                  onChange={(e) => setForm({ ...form, line: e.target.value })}
                  placeholder="Ej. Fine Fragrance Mist"
                  className="w-full h-10 rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 text-sm focus:border-[#9A6B78] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                  Descripción corta
                </label>
                <textarea
                  rows={2}
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                  placeholder="Notas del aroma, beneficios principales o modo de uso..."
                  className="w-full rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] p-3 text-sm focus:border-[#9A6B78] focus:outline-none"
                />
              </div>

              {/* Image Picker & Upload */}
              <div className="sm:col-span-2 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#2D2226]">
                    Foto del producto
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C4D5E] hover:text-[#2D2226] cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Subir foto propia</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {imageError && (
                  <p className="rounded-lg border border-[#F2CFD9] bg-[#FDF2F5] px-3 py-2 text-xs text-[#9E3958]">
                    {imageError}
                  </p>
                )}

                <div className="grid grid-cols-6 gap-2">
                  {STUDIO_IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      title={preset.label}
                      onClick={() => setForm({ ...form, image: preset.url })}
                      className={`relative aspect-square overflow-hidden rounded-lg border-2 transition-all ${
                        form.image === preset.url
                          ? 'border-[#9A6B78] scale-105'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#524348] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isBestSeller}
                    onChange={(e) => setForm({ ...form, isBestSeller: e.target.checked })}
                    className="h-4 w-4 accent-[#9A6B78]"
                  />
                  <span>Mostrar en Más vendidos</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#524348] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isNewArrival}
                    onChange={(e) => setForm({ ...form, isNewArrival: e.target.checked })}
                    className="h-4 w-4 accent-[#9A6B78]"
                  />
                  <span>Mostrar en Recientemente añadidos</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#F3E9ED]">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="h-10 px-4 rounded-lg border border-[#E2D3D8] text-xs font-semibold text-[#5E4D53]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="h-10 px-5 rounded-lg bg-[#9A6B78] hover:bg-[#825461] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                <span>
                  {isSaving
                    ? 'Guardando...'
                    : editingProduct
                    ? 'Guardar cambios'
                    : 'Crear producto'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
