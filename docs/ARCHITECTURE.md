# SwaadSetu System Architecture

## 1. Monorepo Layout

```text
swaadsetu/
├── apps/
│   ├── api/                 # Express 5 REST API + Socket.IO server + services
│   │   └── src/
│   │       ├── config/      # Zod-validated env, Pino logger, Prisma 7 MariaDB adapter
│   │       ├── middleware/  # Auth, RBAC, tenant isolation, Zod validation, error handler
│   │       ├── routes/      # auth, public, restaurant, kitchen, platform-admin
│   │       ├── services/    # order, otp, payment, email, audit
│   │       ├── sockets/     # Authenticated & room-isolated Socket.IO server
│   │       └── utils/       # Argon2/HMAC crypto, AppError, asyncHandler
│   └── web/                 # Next.js App Router frontend
│       └── src/
│           ├── app/         # /, /login, /register, /r/[slug]/*, /restaurant/*, /kitchen, /platform-admin
│           ├── components/  # UI primitives, AuthProvider, DashboardShell
│           ├── features/    # 3D Dining Room (Three.js), Virtual Waiter, Customization Modal, customer types/session helpers
│           └── lib/         # API client, Socket.IO client factory, formatters
├── packages/
│   └── shared/              # Single source of truth for enums, state machine, pricing, Zod schemas, Virtual Waiter rules
├── prisma/
│   ├── schema.prisma        # Relational MySQL schema
│   ├── migrations/          # Versioned Prisma SQL migrations
│   └── seed.ts              # Idempotent development seed ("The Swaad House")
└── docs/                    # Architecture, Database, API, Security, Deployment docs
```

## 2. Shared Domain Logic (`@swaadsetu/shared`)

Both `apps/api` and `apps/web` import shared constants, Zod validation schemas, decimal-safe paise pricing math, order transition matrices, and the deterministic rule-based Virtual Waiter engine from `@swaadsetu/shared`.

## 3. Data & Order Flow

1. **QR Resolution & Session**: Customer scans `/r/[slug]?t=[qrToken]`. `POST /api/v1/table-sessions` verifies the opaque `qrToken` against `DiningTable` and issues an opaque `TableSession` token (hashed with SHA-256 in MySQL, returned via HTTP-only cookie and `x-table-session` header).
2. **Server-Verified Cart**: `POST /api/v1/cart/preview` validates item availability, sold-out flags, variants, and modifier group min/max constraints against the database and returns server-calculated subtotals and taxes.
3. **OTP Verification**: `POST /api/v1/otp/request` stores an HMAC-SHA256 hash of a random 6-digit code in `OtpVerification` with expiry, resend cooldown, and attempt caps.
4. **Transactional Order Creation**: `POST /api/v1/orders` runs inside `prisma.$transaction`, enforces `idempotencyKey` uniqueness, atomically consumes the verified OTP, snapshots menu item/variant/modifier names and prices, creates `Order`, `OrderItem`, `OrderItemModifier`, `OrderStatusHistory`, `Payment`, and `Notification`, then emits `order:created` to the restaurant's room.
5. **Kitchen & Live Tracking**: Staff confirm (`CONFIRMED`) -> Socket emits to `kitchen:<restaurantId>` -> Kitchen advances to `PREPARING` and `READY` -> Staff marks `SERVED` -> Customer tracks live via `order:<orderId>` room and recovers state via `GET /api/v1/orders/:orderId` on reconnect.

## 4. Multi-Tenant Isolation

Every authenticated restaurant endpoint uses `requireRestaurantRole(allowedRoles)`, which extracts `:restaurantId`, verifies an active `RestaurantMember` row for `(restaurantId, authUser.id)`, checks role permissions, and blocks mutations when `restaurant.status === "SUSPENDED"`. Socket rooms are assigned strictly server-side from verified DB memberships or verified `TableSession` ownership.
