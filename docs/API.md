# SwaadSetu REST API Reference (`/api/v1`)

All responses use a consistent JSON envelope:

- Success: `{ "success": true, "data": ... }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... } }`

## Authentication (`/api/v1/auth`)

- `POST /register` — Register user (and optional `PENDING` restaurant).
- `POST /login` — Verify Argon2id password, set `swaadsetu_access` + rotating `swaadsetu_refresh` HTTP-only cookies, return `accessToken`.
- `POST /refresh` — Rotate refresh token (with reuse detection).
- `POST /logout` — Revoke refresh token and clear cookies.
- `GET /me` — Return authenticated user & active restaurant memberships.

## Public & Customer Table Ordering (`/api/v1`)

- `GET /public/restaurants/:slug` — Active restaurant profile, settings, and rating summary.
- `GET /public/restaurants/:slug/menu` — Active categories, items, variants, and modifier groups.
- `GET /public/tables/resolve?slug=...&token=...` — Resolve opaque `qrToken` to table metadata.
- `POST /table-sessions` — Create expiring `TableSession` from verified `qrToken`.
- `GET /table-sessions/:sessionId` — Validate active `TableSession` (`x-table-session` or cookie) and return session orders.
- `POST /otp/request` — Issue 6-digit OTP (rate limited, resend cooldown).
- `POST /otp/verify` — Verify 6-digit OTP (attempt limited, expiry checked).
- `POST /cart/preview` — Validate cart items/variants/modifiers and return server-calculated totals.
- `POST /orders` — Transactional, idempotent order creation (requires valid `TableSession` + verified OTP when enabled).
- `GET /orders/:orderId` — Fetch order tracking & bill (requires staff membership OR owning `TableSession`).
- `POST /orders/:orderId/review` — Submit 1–5 rating and optional comment when `status === "SERVED"`.
- `POST /payments/webhook` — HMAC-verified payment provider webhook (when online payments are enabled).

## Restaurant Management (`/api/v1/restaurants`)

All `:restaurantId/*` routes enforce `authenticateUser` + `requireRestaurantRole(...)`.

- `POST /` — Create a new restaurant (`PENDING` until super-admin approval).
- `GET /:restaurantId`, `PATCH /:restaurantId` — Restaurant profile.
- `POST /:restaurantId/onboarding-payment` — Submit plan selection and onboarding payment/UTR reference while `PENDING`.
- `GET /:restaurantId/notifications`, `POST /:restaurantId/notifications/read` — Read and mark restaurant activity alerts as read.
- `GET/PATCH /:restaurantId/settings` — Tax, timezone, OTP, and ordering flags.
- `GET/POST/PATCH/DELETE /:restaurantId/categories`, `POST /:restaurantId/categories/reorder`
- `GET/POST/PATCH/DELETE /:restaurantId/items`, `POST /:restaurantId/uploads/menu-image`
- `GET/POST/PATCH /:restaurantId/tables`, `GET /:restaurantId/tables/:tableId/qr`, `POST /:restaurantId/tables/:tableId/qr/regenerate`, `POST /:restaurantId/tables/:tableId/qr/revoke`
- `GET/POST/PATCH /:restaurantId/staff`
- `GET /:restaurantId/orders`, `GET /:restaurantId/orders/:orderId`
- `POST /:restaurantId/orders/:orderId/approve | reject | cancel | serve | payment`
- `GET /:restaurantId/analytics/overview | sales | items`

## Kitchen Display (`/api/v1/kitchen`)

- `GET /:restaurantId/orders` — List `CONFIRMED`, `PREPARING`, `READY` orders (`KITCHEN`, `OWNER`, `MANAGER`).
- `POST /:restaurantId/orders/:orderId/start` — `CONFIRMED -> PREPARING`.
- `POST /:restaurantId/orders/:orderId/ready` — `PREPARING -> READY`.

## Platform Super-Admin (`/api/v1/platform-admin`)

Requires `platformRole === "SUPER_ADMIN"`.

- `GET /analytics`
- `GET /restaurants`
- `POST /restaurants/:restaurantId/approve`
- `POST /restaurants/:restaurantId/suspend`
- `GET /audit-logs`
