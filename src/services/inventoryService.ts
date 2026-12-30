import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CategoryId, Product } from '../types/shop';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const PRODUCTS_COLLECTION = 'products';
const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const MAX_ID_LEN = 128;
const MAX_NAME_LEN = 160;
const MAX_BRAND_LEN = 100;
const MAX_LINE_LEN = 120;
const MAX_VOLUME_LEN = 80;
const MAX_IMAGE_LEN = 250000;
const MAX_SHORT_DESC_LEN = 400;
const MAX_FULL_DESC_LEN = 1200;
const MAX_SKIN_TYPES_LEN = 160;
const MAX_ROUTINE_STEP_LEN = 120;
const MAX_INGREDIENTS_COUNT = 10;
const MAX_INGREDIENT_LEN = 120;
const MAX_BATCH_SIZE = 350;

const ALLOWED_CATEGORIES: ReadonlySet<Exclude<CategoryId, 'todos'>> = new Set([
  'productos',
  'velas',
  'victoria-secret',
  'bbw-splash',
  'bbw-minis',
  'sets-regalo',
  'perfumes',
  'labiales',
  'gel-tocador',
  'ambientadores',
  'antibacterial',
  'termos',
]);

function clampString(value: unknown, maxLen: number, fallback: string): string {
  const str = typeof value === 'string' ? value.trim() : '';
  const cleaned = str.length > 0 ? str : fallback;
  return cleaned.slice(0, maxLen);
}

function sanitizeId(rawId: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, MAX_ID_LEN);
  if (!cleaned || !ID_PATTERN.test(cleaned)) {
    return `custom-${Date.now()}`;
  }
  return cleaned;
}

function sanitizeCategory(raw: CategoryId | string): Exclude<CategoryId, 'todos'> {
  if (raw !== 'todos' && ALLOWED_CATEGORIES.has(raw as Exclude<CategoryId, 'todos'>)) {
    return raw as Exclude<CategoryId, 'todos'>;
  }
  return 'productos';
}

function sanitizeIngredients(raw: unknown): string[] {
  const arr = Array.isArray(raw) ? raw : [];
  const cleaned = arr
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, MAX_INGREDIENT_LEN))
    .filter((item) => item.length > 0)
    .slice(0, MAX_INGREDIENTS_COUNT);
  return cleaned.length > 0 ? cleaned : ['Producto original seleccionado'];
}

export interface SanitizedProductData {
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
  isBestSeller: boolean;
  isNewArrival: boolean;
  isFeatured: boolean;
}

export function sanitizeProductPayload(product: Product): SanitizedProductData {
  const id = sanitizeId(product.id);
  const priceUsd = Number.isFinite(product.priceUsd)
    ? Math.min(10000, Math.max(0.5, Number(product.priceUsd.toFixed(2))))
    : 10;
  const stock = Number.isFinite(product.stock)
    ? Math.min(100000, Math.max(0, Math.round(product.stock)))
    : 0;
  const rating = Number.isFinite(product.rating)
    ? Math.min(5, Math.max(0, Number(product.rating.toFixed(1))))
    : 5;
  const rawImage = typeof product.image === 'string' ? product.image.trim() : '';
  if (rawImage.length > MAX_IMAGE_LEN) {
    throw new Error('La imagen es demasiado pesada para guardar en Firebase.');
  }

  return {
    id,
    name: clampString(product.name, MAX_NAME_LEN, 'PRODUCTO GREY BEAUTY'),
    brand: clampString(product.brand, MAX_BRAND_LEN, 'Grey Beauty'),
    line: clampString(product.line, MAX_LINE_LEN, 'Colección'),
    category: sanitizeCategory(product.category),
    priceUsd,
    stock,
    volume: clampString(product.volume, MAX_VOLUME_LEN, 'Unidad'),
    image: clampString(
      rawImage,
      MAX_IMAGE_LEN,
      '/src/assets/images/real/medicube_pink_pdrn_serum.webp'
    ),
    shortDescription: clampString(
      product.shortDescription,
      MAX_SHORT_DESC_LEN,
      'Disponible en Grey Beauty.'
    ),
    fullDescription: clampString(
      product.fullDescription,
      MAX_FULL_DESC_LEN,
      'Producto original disponible en Grey Beauty.'
    ),
    keyIngredients: sanitizeIngredients(product.keyIngredients),
    skinTypes: clampString(
      product.skinTypes,
      MAX_SKIN_TYPES_LEN,
      'Todo tipo de piel / Uso diario'
    ),
    routineStep: clampString(
      product.routineStep,
      MAX_ROUTINE_STEP_LEN,
      'Catálogo Grey Beauty'
    ),
    rating,
    isBestSeller: Boolean(product.isBestSeller),
    isNewArrival: Boolean(product.isNewArrival),
    isFeatured: Boolean(product.isFeatured),
  };
}

export async function fetchProductsFromFirestore(): Promise<Product[]> {
  try {
    // Query explicitly satisfies firestore.rules: allow list: if resource.data.priceUsd > 0;
    const q = query(
      collection(db, PRODUCTS_COLLECTION),
      where('priceUsd', '>', 0),
      limit(500)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((snap) => {
      const data = snap.data() as Record<string, unknown>;
      return {
        id: String(data.id ?? snap.id),
        name: String(data.name ?? ''),
        brand: String(data.brand ?? 'Grey Beauty'),
        line: String(data.line ?? 'Colección'),
        category: sanitizeCategory(String(data.category ?? 'productos')),
        priceUsd: Number(data.priceUsd ?? 0),
        stock: Number(data.stock ?? 0),
        volume: String(data.volume ?? 'Unidad'),
        image: String(data.image ?? ''),
        shortDescription: String(data.shortDescription ?? ''),
        fullDescription: String(data.fullDescription ?? ''),
        keyIngredients: sanitizeIngredients(data.keyIngredients),
        skinTypes: String(data.skinTypes ?? 'Todo tipo de piel'),
        routineStep: String(data.routineStep ?? 'Catálogo Grey Beauty'),
        rating: Number(data.rating ?? 5),
        isBestSeller: Boolean(data.isBestSeller),
        isNewArrival: Boolean(data.isNewArrival),
        isFeatured: Boolean(data.isFeatured),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
  }
}

export async function createProductInFirestore(product: Product): Promise<Product> {
  const sanitized = sanitizeProductPayload(product);
  const path = `${PRODUCTS_COLLECTION}/${sanitized.id}`;
  try {
    await setDoc(doc(db, PRODUCTS_COLLECTION, sanitized.id), {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProductInFirestore(product: Product): Promise<Product> {
  const sanitized = sanitizeProductPayload(product);
  const path = `${PRODUCTS_COLLECTION}/${sanitized.id}`;
  const { id: _ignoredId, ...updatableFields } = sanitized;
  void _ignoredId;
  try {
    await updateDoc(doc(db, PRODUCTS_COLLECTION, sanitized.id), {
      ...updatableFields,
      updatedAt: serverTimestamp(),
    });
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProductStockInFirestore(
  productId: string,
  nextStock: number
): Promise<number> {
  const safeId = sanitizeId(productId);
  const safeStock = Math.min(100000, Math.max(0, Math.round(nextStock)));
  const path = `${PRODUCTS_COLLECTION}/${safeId}`;
  try {
    await updateDoc(doc(db, PRODUCTS_COLLECTION, safeId), {
      stock: safeStock,
      updatedAt: serverTimestamp(),
    });
    return safeStock;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProductInFirestore(productId: string): Promise<void> {
  const safeId = sanitizeId(productId);
  const path = `${PRODUCTS_COLLECTION}/${safeId}`;
  try {
    await deleteDoc(doc(db, PRODUCTS_COLLECTION, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedCatalogToFirestore(products: Product[]): Promise<number> {
  let written = 0;
  try {
    for (let i = 0; i < products.length; i += MAX_BATCH_SIZE) {
      const chunk = products.slice(i, i + MAX_BATCH_SIZE);
      const batch = writeBatch(db);
      for (const product of chunk) {
        const sanitized = sanitizeProductPayload(product);
        const ref = doc(db, PRODUCTS_COLLECTION, sanitized.id);
        batch.set(ref, {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        written += 1;
      }
      await batch.commit();
    }
    return written;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PRODUCTS_COLLECTION);
  }
}
