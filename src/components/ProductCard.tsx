import React, { useState } from 'react';
import { Heart, Minus, Plus, ShoppingCart, Star, Check } from 'lucide-react';
import { Product } from '../types/shop';

interface ProductCardProps {
  product: Product;
  isFavorite: boolean;
  cartQuantity: number;
  showRating?: boolean;
  onToggleFavorite: (id: string) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onOpenDetail: (product: Product) => void;
}

export function formatPrice(priceUsd: number): string {
  return `$${priceUsd.toFixed(2)}`;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isFavorite,
  cartQuantity,
  showRating = false,
  onToggleFavorite,
  onAddToCart,
  onOpenDetail,
}) => {
  const [localQty, setLocalQty] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);
  const [imgError, setImgError] = useState<boolean>(false);

  const remainingStock = Math.max(0, product.stock - cartQuantity);
  const isOutOfStock = product.stock <= 0 || remainingStock <= 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    const qtyToAdd = Math.min(remainingStock, Math.max(1, localQty));
    onAddToCart(product, qtyToAdd);
    setLocalQty(1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLocalQty((prev) => Math.max(1, prev - 1));
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLocalQty((prev) => Math.min(Math.max(1, remainingStock), prev + 1));
  };

  return (
    <article
      onClick={() => onOpenDetail(product)}
      className="group flex flex-col bg-white rounded-xl border border-[#EFE6E9] p-2.5 sm:p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(124,77,94,0.08)] cursor-pointer"
    >
      {/* Image Container */}
      <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-white mb-3">
        {!imgError ? (
          <img
            src={product.image}
            alt={`${product.brand} ${product.name}`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.04] ${
              product.stock <= 0 ? 'opacity-60 grayscale-[30%]' : ''
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F9EFF2] to-[#EFE1E6] p-4 text-center">
            <span className="font-serif text-lg font-semibold text-[#7C4D5E]">{product.brand}</span>
            <span className="mt-1 text-xs text-[#6E565F]">{product.name}</span>
          </div>
        )}

        {/* Wishlist toggle */}
        <button
          type="button"
          aria-label={isFavorite ? `Quitar ${product.name} de favoritos` : `Agregar ${product.name} a favoritos`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product.id);
          }}
          className={`absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/85 backdrop-blur-sm transition-colors ${
            isFavorite
              ? 'text-[#B4536F]'
              : 'text-[#6E565F] hover:text-[#B4536F]'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFavorite ? 'fill-[#B4536F]' : ''}`} />
        </button>

        {cartQuantity > 0 && (
          <span className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded text-[11px] font-medium text-[#7C4D5E] tabular-nums">
            {cartQuantity} en carrito
          </span>
        )}
      </div>

      {/* Product Info */}
      <div className="flex flex-1 flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-medium text-[#8C6E78]">
            <span className="truncate uppercase tracking-wider">{product.brand}</span>
            <span className="shrink-0 tabular-nums">
              {product.stock <= 0
                ? 'Agotado'
                : product.stock === 1
                ? '1 disp.'
                : `${product.stock} disp.`}
            </span>
          </div>
          <h3 className="mt-0.5 text-[12px] sm:text-[13px] font-bold leading-snug text-[#6A3548] line-clamp-2 min-h-[2.25rem]">
            {product.name}
          </h3>

          {showRating && (
            <div className="mt-1 flex items-center gap-0.5 text-[#C99B6B]" aria-label={`Valoración ${product.rating} de 5`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="h-3 w-3 fill-current" />
              ))}
              <span className="ml-1 text-[11px] text-[#7D666E] tabular-nums">{product.rating.toFixed(1)}</span>
            </div>
          )}
        </div>

        {/* Bottom Price + Stepper + Quick Add Cart row */}
        <div className="mt-2 pt-2 border-t border-[#F5ECEF] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-1">
          <span className="text-[14px] sm:text-[15px] font-bold sm:font-semibold text-[#7C4256] tabular-nums whitespace-nowrap">
            {formatPrice(product.priceUsd)}
          </span>

          {product.stock <= 0 ? (
            <span className="text-[11px] font-semibold text-[#9E8790]">Agotado</span>
          ) : (
            <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-1 w-full sm:w-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center rounded-md border border-[#E5D7DC] bg-[#FCF9FA] h-9 flex-1 sm:flex-initial justify-between sm:justify-center">
                <button
                  type="button"
                  aria-label="Disminuir cantidad"
                  onClick={handleDecrement}
                  className="flex h-full w-8 sm:w-7 items-center justify-center text-[#7C4256] hover:text-[#6A3548] transition-colors"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center text-xs font-semibold text-[#6A3548] tabular-nums">
                  {Math.min(localQty, Math.max(1, remainingStock))}
                </span>
                <button
                  type="button"
                  aria-label="Aumentar cantidad"
                  onClick={handleIncrement}
                  disabled={localQty >= remainingStock}
                  className="flex h-full w-8 sm:w-7 items-center justify-center text-[#7C4256] hover:text-[#6A3548] disabled:opacity-35 transition-colors"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                aria-label={`Agregar ${product.name} al carrito`}
                onClick={handleQuickAdd}
                className={`flex h-9 w-10 sm:w-9 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-45 ${
                  justAdded
                    ? 'bg-[#2D6A4F] text-white'
                    : 'bg-[#9A6B78] text-white hover:bg-[#825461]'
                }`}
              >
                {justAdded ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
