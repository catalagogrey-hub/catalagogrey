# Grey Beauty — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Catch-All**: All unspecified Firestore paths reject reads and writes.
2. **Public Non-PII Catalog (`/products/{productId}`)**:
   - Storefront customers (signed-in or anonymous visitors) can `get` and `list` products because `Product` contains zero PII.
   - Only verified admins (`isAdmin()`: verified email `catalagogrey@gmail.com` **or** doc in `/admins/{uid}` with `email_verified == true`) can `create`, `update`, or `delete` products.
3. **Strict Document IDs & Schema**:
   - Every single-doc operation (`get`, `create`, `update`, `delete`) enforces `isValidId(productId)` matching `^[a-zA-Z0-9_\-]+$` (<= 128 chars).
   - `incoming().id` must match the `{productId}` path parameter on `create` and `update`.
   - `Product` creation requires exact required keys (`hasAll`) and forbids shadow keys (`hasOnly`).
   - `Product` updates are wrapped by `isValidProduct(incoming())`, require `affectedKeys().hasOnly(...)`, preserve immutable `id` and `createdAt`, and enforce `updatedAt == request.time`.
   - `priceUsd` is a number in `(0, 10000]`; `stock` is a non-negative integer/number in `[0, 100000]`; `rating` is in `[0, 5]`.
   - `keyIngredients` is a bounded list (`1 <= size <= 10`) with string first element check (`keyIngredients[0] is string && keyIngredients[0].size() <= 120`).
   - `category` is constrained to the exact 12 storefront category slugs.
4. **Private Admin Allowlist (`/admins/{adminId}`)**:
   - Contains admin email (PII). Strict `isAdmin()` only for `get`, `list`, `create`, `update`, `delete`.
   - Non-admin users can never self-assign admin status or read admin emails.
   - `email_verified == true` is mandatory for all admin checks.
5. **Startup Connectivity Check (`/test/connection`)**:
   - Only `allow get: if true;` on the exact sentinel doc `/test/connection` for `testConnection()`. No `list` or `write`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Product Create**: Anonymous visitor writes a valid product to `/products/evil-1`.
2. **Non-Owner Authenticated Product Update**: Signed-in Gmail user (`other@gmail.com`) updates `priceUsd` on `/products/prod-1`.
3. **Unverified Admin Email Spoof**: User token has `email: 'catalagogrey@gmail.com'` with `email_verified: false` attempting `create` on `/products/prod-2`.
4. **Shadow Field Injection on Create**: Admin creates a product with an extra ghost field `{ isVerified: true }`.
5. **ID Poisoning**: Admin creates `/products/bad$id with spaces!` or a 200-char document ID.
6. **Path/Body ID Mismatch**: Admin creates `/products/prod-a` with body `{ id: 'prod-b' }`.
7. **Value Poisoning on Update**: Admin updates `stock` to `-5` or `"unlimited"` or `priceUsd` to `0`.
8. **Unbounded String / Denial of Wallet**: Admin sends a 500 KB `shortDescription` or 300 KB `image` string.
9. **Unbounded Array / Invalid Element Type**: Admin sends `keyIngredients` with 15 entries or `[123]` instead of strings.
10. **Immutable Field Tampering**: Admin attempts to overwrite `createdAt` or `id` on `update`.
11. **Client-Forged Timestamp**: Admin sends a past client `Date` for `updatedAt` instead of `serverTimestamp()`.
12. **Self-Assigned Admin Escalation**: Regular user writes `/admins/{theirUid}` to grant themselves admin access.

## 3. Relationship Mapping (Phase 2)
- `/products/{productId}`: Top-level public catalog; write authority derives strictly from `isAdmin()`.
- `/admins/{adminId}`: Root RBAC authority document; managed only by bootstrapped verified owner (`catalagogrey@gmail.com`) or existing admin.
- `/test/connection`: Read-only health check sentinel for startup `getDocFromServer()`.
