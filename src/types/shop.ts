export type CategoryId =
  | 'todos'
  | 'productos'
  | 'velas'
  | 'victoria-secret'
  | 'bbw-splash'
  | 'bbw-minis'
  | 'sets-regalo'
  | 'perfumes'
  | 'labiales'
  | 'gel-tocador'
  | 'ambientadores'
  | 'antibacterial'
  | 'termos';

export interface Product {
  id: string;
  name: string;
  brand: string;
  line: string;
  category: Exclude<CategoryId, 'todos'>;
  priceUsd: number;
  stock: number;
  volume: string;
  image: string;
  shortDescription: string;
  fullDescription: string;
  keyIngredients: string[];
  skinTypes: string;
  routineStep: string;
  rating: number;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  isFeatured?: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetCategory: CategoryId;
  image: string;
  accentTone: 'rose' | 'ivory' | 'mauve';
}

export interface CheckoutForm {
  fullName: string;
  phone: string;
  deliveryAddress: string;
  paymentMethod: 'Pago Móvil' | 'Zelle' | 'Efectivo' | 'Transferencia';
  notes: string;
}
