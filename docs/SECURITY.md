# SwaadSetu Security Architecture

## 1. Authentication & Passwords

- Passwords hashed with **Argon2id** (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).
- Short-lived JWT access tokens (`15m`) paired with opaque, SHA-256 hashed rotating refresh tokens stored in `RefreshToken` and HTTP-only `SameSite=Lax` cookies.
- Refresh token reuse triggers automatic revocation of all active refresh tokens for that user.

## 2. Authorization & Tenant Isolation

- Every restaurant route enforces `requireRestaurantRole(allowedRoles)` against `RestaurantMember(restaurantId, userId)`.
- Staff invitation explicitly rejects `OWNER` or `SUPER_ADMIN` escalation.
- Kitchen staff cannot approve/reject/serve orders; front-desk staff cannot mutate kitchen preparation stages directly.

## 3. QR & Table Sessions

- QR codes contain only the restaurant slug and an opaque random `qrToken`—never database primary keys.
- Revoking or regenerating a table's QR code immediately invalidates existing `TableSession` records for that table.
- Customers cannot modify URL parameters to hijack another table's session because order creation derives `tableId` strictly from the verified server-side `TableSession`.

## 4. OTP Verification

- Random 6-digit OTP generated via `crypto.randomInt`.
- Persisted strictly as an HMAC-SHA256 digest bound to `verificationId` (`OTP_HMAC_SECRET`).
- Enforces expiration (`OTP_EXPIRY_SECONDS`), resend cooldown (`OTP_RESEND_COOLDOWN_SECONDS`), per-phone hourly limit, max attempts (`OTP_MAX_ATTEMPTS`), and atomic one-time consumption (`consumedAt`) during order creation.
- Development console logging (`OTP_MODE=dev`) is blocked when `NODE_ENV=production`.

## 5. Orders & Payments

- All pricing, modifiers, and taxes are computed server-side inside `prisma.$transaction`.
- Duplicate order clicks are prevented via `@@unique([restaurantId, idempotencyKey])`.
- Online payments are disabled by default; webhook verification requires timing-safe HMAC signature matching (`PAYMENT_WEBHOOK_SECRET`).

## 6. Known Limitations & Hardening Notes

- Cookie-authenticated cross-origin browser requests rely on strict `CORS_ORIGIN` allowlisting and `SameSite=Lax` cookies; deploying behind a shared parent domain with HTTPS and `SameSite=Strict` + explicit CSRF double-submit tokens is recommended for multi-origin production deployments.
- Rate limiting is currently in-memory per API instance (`express-rate-limit`); multi-instance horizontal scaling should attach a Redis store.
