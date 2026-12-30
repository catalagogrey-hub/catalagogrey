import React, { useMemo, useState } from 'react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  MessageCircle,
  Copy,
  Check,
  ArrowLeft,
} from 'lucide-react';
import { CartItem, CheckoutForm } from '../types/shop';
import { STORE_CONFIG } from '../data/greyBeautyCatalog';
import { formatPrice } from './ProductCard';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [copied, setCopied] = useState(false);
  const [orderSent, setOrderSent] = useState(false);
  const [form, setForm] = useState<CheckoutForm>({
    fullName: '',
    phone: '',
    deliveryAddress: '',
    paymentMethod: 'Pago Móvil',
    notes: '',
  });

  const subtotalUsd = useMemo(
    () => items.reduce((sum, item) => sum + item.product.priceUsd * item.quantity, 0),
    [items]
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const whatsappMessage = useMemo(() => {
    const lines: string[] = [
      `Hola *${STORE_CONFIG.storeName}*! Quiero finalizar el siguiente pedido:`,
      '',
      '*Detalle del pedido:*',
    ];

    items.forEach((item, index) => {
      const lineTotal = item.product.priceUsd * item.quantity;
      lines.push(
        `${index + 1}. ${item.product.name} (${item.quantity} x ${formatPrice(item.product.priceUsd)}) = ${formatPrice(lineTotal)}`
      );
    });

    lines.push('');
    lines.push(`*Subtotal:* ${formatPrice(subtotalUsd)}`);
    lines.push('*Envío:* Por coordinar según zona');
    lines.push(`*Total estimado:* ${formatPrice(subtotalUsd)}`);
    lines.push('');
    lines.push('*Datos de entrega:*');
    lines.push(`• Nombre: ${form.fullName.trim() || 'Por confirmar'}`);
    lines.push(`• Teléfono: ${form.phone.trim() || 'Por confirmar'}`);
    lines.push(`• Dirección / Zona: ${form.deliveryAddress.trim() || 'Por confirmar'}`);
    lines.push(`• Método de pago: ${form.paymentMethod}`);
    if (form.notes.trim()) {
      lines.push(`• Notas: ${form.notes.trim()}`);
    }

    return lines.join('\n');
  }, [items, subtotalUsd, form]);

  const whatsappUrl = useMemo(() => {
    return `https://wa.me/${STORE_CONFIG.whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;
  }, [whatsappMessage]);

  const isFormValid = form.fullName.trim().length >= 2 && form.deliveryAddress.trim().length >= 3;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#2D2226]/45 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Carrito de compras Grey Beauty"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full max-w-md flex-col bg-[#FCF9FA] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#EFE6E9] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                aria-label="Volver al carrito"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#5E4D53] hover:bg-[#F7EEF1]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#2D2226]">
                {step === 'cart' ? 'Tu Carrito de Compras' : 'Finalizar por WhatsApp'}
              </h2>
              <p className="text-xs text-[#7D666E] tabular-nums">
                {totalCount} {totalCount === 1 ? 'producto' : 'productos'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar carrito"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#5E4D53] hover:bg-[#F7EEF1] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F5EBEF] text-[#9A6B78] mb-4">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#2D2226]">
                Tu carrito está vacío
              </h3>
              <p className="mt-1.5 max-w-xs text-sm text-[#7D666E]">
                Explora nuestro catálogo de skincare, velas aromáticas, splash y fragancias Victoria’s Secret.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 rounded-lg bg-[#9A6B78] px-6 py-3 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[#825461] transition-colors"
              >
                Explorar productos
              </button>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-3">
              {items.map(({ product, quantity }) => (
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
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#8C6E78] uppercase">
                          {product.brand} · Disp: {product.stock}
                        </p>
                        <h4 className="text-xs font-bold text-[#2D2226] truncate">
                          {product.name}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Eliminar ${product.name}`}
                        className="p-1 text-[#9E8790] hover:text-[#B4536F] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-md border border-[#E5D7DC] bg-[#FCF9FA] h-8">
                        <button
                          type="button"
                          aria-label="Reducir cantidad"
                          onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                          className="flex h-full w-7 items-center justify-center text-[#5E4D53] hover:text-[#2D2226]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Aumentar cantidad"
                          disabled={quantity >= product.stock}
                          onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                          className="flex h-full w-7 items-center justify-center text-[#5E4D53] hover:text-[#2D2226] disabled:opacity-35"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold text-[#5E3A47] tabular-nums">
                        {formatPrice(product.priceUsd * quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-xs font-medium text-[#8C6E78] underline hover:text-[#2D2226]"
                >
                  Vaciar carrito
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#EFE6E9] bg-white p-4 space-y-3.5">
                <p className="text-xs text-[#6E565F]">
                  Completa tus datos para generar tu orden lista y enviarla directo al WhatsApp de{' '}
                  <strong className="text-[#2D2226]">Grey Beauty</strong>.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                    Nombre y Apellido *
                  </label>
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Ej. Camila Rodríguez"
                    className="w-full rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 py-2.5 text-sm text-[#2D2226] placeholder:text-[#A49198] focus:border-[#9A6B78] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                    Teléfono de contacto
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Ej. 0412-1234567"
                    className="w-full rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 py-2.5 text-sm text-[#2D2226] placeholder:text-[#A49198] focus:border-[#9A6B78] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                    Dirección de envío o retiro *
                  </label>
                  <input
                    type="text"
                    value={form.deliveryAddress}
                    onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
                    placeholder="Ej. Caracas, Chacao / Envío MRW"
                    className="w-full rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 py-2.5 text-sm text-[#2D2226] placeholder:text-[#A49198] focus:border-[#9A6B78] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                    Método de pago preferido
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Pago Móvil', 'Zelle', 'Efectivo', 'Transferencia'] as const).map(
                      (method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setForm({ ...form, paymentMethod: method })}
                          className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            form.paymentMethod === method
                              ? 'border-[#9A6B78] bg-[#F5EBEF] text-[#5E3A47]'
                              : 'border-[#E5D7DC] bg-white text-[#6E565F] hover:border-[#C9AEB8]'
                          }`}
                        >
                          {method}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2D2226] mb-1">
                    Notas adicionales (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Horario de entrega, detalles adicionales..."
                    className="w-full rounded-lg border border-[#E2D3D8] bg-[#FCF9FA] px-3 py-2 text-sm text-[#2D2226] placeholder:text-[#A49198] focus:border-[#9A6B78] focus:outline-none"
                  />
                </div>
              </div>

              {/* Order Preview Box */}
              <div className="rounded-xl border border-[#EFE6E9] bg-white p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#2D2226]">
                    Vista previa del mensaje
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#7C4D5E] hover:text-[#2D2226]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
                <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-[#5E4D53] bg-[#FCF9FA] p-2.5 rounded-lg border border-[#F2E9EC]">
                  {whatsappMessage}
                </pre>
              </div>

              {orderSent && (
                <div className="rounded-xl border border-[#B7E4C7] bg-[#ECFDF5] p-3 text-xs text-[#1B4332]">
                  Pedido preparado en WhatsApp. Si no se abrió automáticamente, puedes usar el botón
                  “Copiar” de arriba o volver a presionar el enlace.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        {items.length > 0 && (
          <div className="border-t border-[#EFE6E9] bg-white px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6E565F]">Subtotal</span>
              <span className="text-lg font-bold text-[#2D2226] tabular-nums">
                {formatPrice(subtotalUsd)}
              </span>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full h-12 rounded-lg bg-[#9A6B78] hover:bg-[#825461] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Continuar compra por WhatsApp</span>
              </button>
            ) : (
              <div className="space-y-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOrderSent(true)}
                  className={`w-full h-12 rounded-lg text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                    isFormValid
                      ? 'bg-[#25A25A] hover:bg-[#1E8A4B]'
                      : 'bg-[#25A25A]/85 hover:bg-[#25A25A]'
                  }`}
                >
                  <MessageCircle className="h-5 w-5" />
                  <span>Enviar pedido a WhatsApp</span>
                </a>
                {!isFormValid && (
                  <p className="text-center text-[11px] text-[#8C6E78]">
                    Sugerencia: ingresa tu nombre y dirección para agilizar tu envío.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
