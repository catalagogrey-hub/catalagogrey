import React, { useState, useEffect } from 'react';
import { X, Minus, Plus, ShoppingBag, Heart, Sparkles, Check } from 'lucide-react';
import { Product } from '../types/shop';
import { formatPrice } from './ProductCard';

interface ProductModalProps {
  product: Product | null;
  isFavorite: boolean;
  cartQuantity: number;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  isFavorite,
  cartQuantity,
  onClose,
  onToggleFavorite,
  onAddToCart,
}) => {
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setQty(1);
    setAddedFeedback(false);
  }, [product?.id]);

  if (!product) return null;

  const remainingStock = Math.max(0, product.stock - cartQuantity);
  const isOutOfStock = product.stock <= 0 || remainingStock <= 0;

  const handleAdd = () => {
    if (isOutOfStock) return;
    onAddToCart(product, Math.min(remainingStock, qty));
    setAddedFeedback(true);
    setTimeout(() => {
      setAddedFeedback(false);
      onClose();
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2D2226]/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl border border-[#EFE6E9] pb-[env(safe-area-inset-bottom)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle de producto"
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#2D2226] hover:bg-[#F7EEF1] transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left studio image */}
          <div className="bg-white p-5 sm:p-8 flex items-center justify-center border-b md:border-b-0 md:border-r border-[#F3E9ED]">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="aspect-square w-full max-w-[240px] sm:max-w-[320px] rounded-xl object-contain"
            />
          </div>

          {/* Right purchase module */}
          <div className="p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#8C6E78]">
                <span>{product.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{product.line}</span>
                <span aria-hidden="true">·</span>
                <span>{product.volume}</span>
              </div>

              <h2 id="modal-product-title" className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#2D2226] leading-tight">
                {product.name}
              </h2>

              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-xl font-semibold text-[#8A5A68] tabular-nums">
                  {formatPrice(product.priceUsd)}
                </p>
                <span className="text-xs font-medium text-[#6E565F] tabular-nums">
                  {product.stock <= 0
                    ? 'Agotado en inventario'
                    : `${product.stock} ${product.stock === 1 ? 'unidad disponible' : 'unidades disponibles'}`}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#524348]">
                {product.fullDescription}
              </p>

              <div className="mt-4 pt-4 border-t border-[#F3E9ED] space-y-2.5 text-xs text-[#5E4D53]">
                <div>
                  <span className="font-semibold text-[#2D2226]">Uso recomendado: </span>
                  <span>{product.routineStep}</span>
                </div>
                <div>
                  <span className="font-semibold text-[#2D2226]">Ideal para: </span>
                  <span>{product.skinTypes}</span>
                </div>
                <div>
                  <span className="font-semibold text-[#2D2226]">Notas / Activos: </span>
                  <span>{product.keyIngredients.join(' · ')}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#F3E9ED] flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] h-11">
                  <button
                    type="button"
                    aria-label="Restar unidad"
                    disabled={isOutOfStock}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="flex h-full w-10 items-center justify-center text-[#5E4D53] hover:text-[#2D2226] disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">
                    {isOutOfStock ? 0 : Math.min(qty, remainingStock)}
                  </span>
                  <button
                    type="button"
                    aria-label="Sumar unidad"
                    disabled={isOutOfStock || qty >= remainingStock}
                    onClick={() => setQty((q) => Math.min(remainingStock, q + 1))}
                    className="flex h-full w-10 items-center justify-center text-[#5E4D53] hover:text-[#2D2226] disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={handleAdd}
                  className={`flex-1 h-11 rounded-lg px-5 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${
                    addedFeedback ? 'bg-[#2D6A4F]' : 'bg-[#2D2226] hover:bg-[#7C4D5E]'
                  }`}
                >
                  {isOutOfStock ? (
                    <span>{product.stock <= 0 ? 'Agotado' : 'Máximo en carrito'}</span>
                  ) : addedFeedback ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Agregado a tu carrito</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" />
                      <span>
                        Agregar · {formatPrice(product.priceUsd * Math.min(qty, remainingStock))}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(product.id)}
                  aria-label="Guardar en favoritos"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2D3D8] text-[#6E565F] hover:text-[#B4536F] transition-colors"
                >
                  <Heart className={`h-5 w-5 ${isFavorite ? 'fill-[#B4536F] text-[#B4536F]' : ''}`} />
                </button>
              </div>
              <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#7D666E]">
                <Sparkles className="h-3.5 w-3.5 text-[#9A6B78]" />
                <span>Productos 100% originales en Grey Beauty</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
