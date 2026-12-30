/**
 * Firestore Security Rules Test Suite Specification (Phase 0 TDD)
 *
 * Run against the Firebase Local Emulator with `@firebase/rules-unit-testing`:
 *   npm install --save-dev @firebase/rules-unit-testing vitest
 *
 * This file documents and verifies that all 12 adversarial "Dirty Dozen"
 * payloads return PERMISSION_DENIED and legitimate storefront/owner flows pass.
 */

export const OWNER_EMAIL = 'catalagogrey@gmail.com';

export const VALID_PRODUCT_PAYLOAD = {
  id: 'prod-test-mist',
  name: 'VELVET PETALS MIST',
  brand: "Victoria's Secret",
  line: 'Fine Fragrance Mist',
  category: 'victoria-secret',
  priceUsd: 16.0,
  stock: 4,
  volume: '250 ml',
  image: '/src/assets/images/real/vs_velvet_petals.webp',
  shortDescription: 'Notas florales dulces y cremosas de uso diario.',
  fullDescription: 'Fine Fragrance Mist original Victoria’s Secret disponible en Grey Beauty.',
  keyIngredients: ['Flores exuberantes', 'Glaseado de almendras'],
  skinTypes: 'Todo tipo de piel',
  routineStep: 'Fragancia corporal',
  rating: 4.9,
  isBestSeller: true,
  isNewArrival: false,
  isFeatured: false,
};

export const DIRTY_DOZEN_CASES = [
  {
    id: 1,
    name: 'Unauthenticated product create',
    actor: 'unauthenticated',
    operation: 'create',
    path: 'products/evil-1',
    payload: { ...VALID_PRODUCT_PAYLOAD, id: 'evil-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-owner authenticated product price update',
    actor: { uid: 'customer-1', email: 'other@gmail.com', email_verified: true },
    operation: 'update',
    path: 'products/prod-test-mist',
    payload: { priceUsd: 1.0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified owner email spoof',
    actor: { uid: 'spoof-1', email: OWNER_EMAIL, email_verified: false },
    operation: 'create',
    path: 'products/prod-spoof',
    payload: { ...VALID_PRODUCT_PAYLOAD, id: 'prod-spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on create',
    actor: { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true },
    operation: 'create',
    path: 'products/prod-shadow',
    payload: { ...VALID_PRODUCT_PAYLOAD, id: 'prod-shadow', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'ID poisoning with invalid characters',
    actor: { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true },
    operation: 'create',
    path: 'products/bad$id with spaces!',
    payload: { ...VALID_PRODUCT_PAYLOAD, id: 'bad$id with spaces!' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path and body ID mismatch',
    actor: { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true },
    operation: 'create',
    path: 'products/prod-a',
    payload: { ...VALID_PRODUCT_PAYLOAD, id: 'prod-b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Value poisoning negative stock',
    actor: { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true },
    operation: 'update',
    path: 'products/prod-test-mist',
    payload: { stock: -5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Oversized description string (Denial of Wallet)',
    actor: { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true },
    operation: 'create',
    path: 'products/prod-giant',
    payload: { ...VALID_PRODUCT_PAYLOAD, id: 'prod-giant', shortDescription: 'x'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unbounded keyIngredients array or invalid element type',
    actor: { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true },
    operation: 'create',
    path: 'products/prod-bad-list',
    payload: { ...VALID_PRODUCT_PAYLOAD, id: 'prod-bad-list', keyIngredients: [123, 456] },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable createdAt tampering on update',
    actor: { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true },
    operation: 'update',
    path: 'products/prod-test-mist',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-forged updatedAt timestamp',
    actor: { uid: 'owner-1', email: OWNER_EMAIL, email_verified: true },
    operation: 'update',
    path: 'products/prod-test-mist',
    payload: { stock: 2, updatedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Self-assigned admin escalation',
    actor: { uid: 'customer-1', email: 'other@gmail.com', email_verified: true },
    operation: 'create',
    path: 'admins/customer-1',
    payload: { uid: 'customer-1', email: 'other@gmail.com' },
    expected: 'PERMISSION_DENIED',
  },
] as const;
