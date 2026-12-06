<div align="center">

# SwaadSetu

### _Har Table Par, Ek Naya Swaad Experience._

**Full-Stack, Multi-Tenant Digital Restaurant Experience & Kitchen Orchestration Platform**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15_App_Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![Express](https://img.shields.io/badge/Express-5_REST_API-353535?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Three.js](https://img.shields.io/badge/Three.js-3D_Dining_Room-111111?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7.10_ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![MySQL](https://img.shields.io/badge/MySQL-8_Relational-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Real--Time-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)

[Platform Overview](#-why-swaadsetu) · [Live Workflow](#-how-the-platform-works) · [Key Features](#-key-features--workspaces) · [Architecture](#-architecture--routes) · [Quick Start](#-quick-start-local-development) · [Verification](#-testing--quality-gates)

</div>

---

## Why SwaadSetu?

**SwaadSetu** blends _Swaad_ (taste) and _Setu_ (bridge) to connect **diners**, **front-of-house teams**, and **kitchen chefs** in one unified real-time platform.

Instead of handing guests a static PDF or web list after scanning a QR code, SwaadSetu opens an **interactive WebGL 3D Dining Pavilion** paired with a **deterministic rule-based Virtual Waiter**, **OTP-protected transactional checkout**, a **real-time Front-Desk Command Center**, and a **high-contrast Kitchen Display System (KDS)**—all engineered with strict multi-tenant isolation and zero paid third-party AI or image APIs.

---

## How the Platform Works

```mermaid
flowchart LR
    A["1. Table QR Scan<br/>/r/[slug]?t=token"] --> B["2. Verified TableSession<br/>& 3D Dining Room"]
    B --> C["3. Virtual Waiter +<br/>Variants & Modifiers"]
    C --> D["4. Server Pricing +<br/>HMAC OTP Checkout"]
    D --> E["5. Orders Desk<br/>Front-Desk Approval"]
    E --> F["6. Kitchen Display<br/>CONFIRMED -> PREPARING -> READY"]
    F --> G["7. Table Serve &<br/>Live Tracking + Bill"]
```

### Paid Tenant Onboarding & Role Model

1. **Register Restaurant (`/register`)**: New restaurants register in `PENDING` state with onboarding operations locked at the API layer (`403 RESTAURANT_PENDING_APPROVAL`).
2. **Submit Onboarding Payment**: Owners choose a plan and submit their payment/UTR reference inside the Command Center (`/restaurant`).
3. **Super Admin Approval (`/platform-admin`)**: Platform administrators verify onboarding payments and activate the tenant (`ACTIVE` + `VERIFIED`).
4. **Focused 3-Role Operations**: Unlocked restaurants operate with **Restaurant Owner**, **Front-Desk Staff (`STAFF`)**, and **Kitchen Staff (`KITCHEN`)**.

---

## Key Features & Workspaces

### 1. Guest Experience (`/r/[restaurantSlug]`)

- **Cryptographically Bound QR Entry**: Opaque `qrToken` verification creates expiring, hashed `TableSession` records (`x-table-session` + HTTP-only cookie) — revoking or regenerating a table's QR invalidates active sessions immediately.
- **Interactive 3D Dining Room (`Three.js`)**:
  - Walk/orbit through a warm Indian dining pavilion with clickable cuisine stations and brass rotating presentation turntables.
  - Switch room lighting moods (_Ambience Switcher_), trigger a guided **Chef's 3D Tour**, follow curated **Craving Flights**, inspect nearby stations via the **Floor Radar Mini-Map**, and pick dishes from the **Station Tasting Tray**.
- **Rule-Based Virtual Waiter**: Answers dietary (`Veg`, `Non-Veg`, `Vegan`, `Jain`, `Gluten-Free`), allergen, budget, spice-level, and pairing questions strictly from live database menu records—never fabricates dishes or ingredients.
- **Transactional Checkout & Live Tracking**:
  - Server-computed subtotals, variants, modifier constraints, GST/taxes, and `idempotencyKey` deduplication.
  - 6-digit HMAC-hashed OTP verification (`OTP_MODE=dev` logs codes server-side for local demos; `OTP_MODE=sms` plugs into an SMS adapter).
  - Real-time Socket.IO tracker (`/r/[restaurantSlug]/track/[orderId]`) with progress bar, timeline audit trail, printable bill, and post-service (`SERVED`) star ratings.

### 2. Restaurant Command Center (`/restaurant/**`)

| Workspace       | Route                   | Highlights                                                                                           |
| --------------- | ----------------------- | ---------------------------------------------------------------------------------------------------- |
| **Overview**    | `/restaurant`           | Timezone-aware shift KPIs, Immediate Action pending orders queue, Live Floor Table Pulse, Onboarding |
| **Orders Desk** | `/restaurant/orders`    | Status pill filters, shift counters, 5-stage progress strips, age badges, Approve/Reject/Serve/Paid  |
| **Menu Studio** | `/restaurant/menu`      | Category ordering, stock toggles, local image upload, Portion Variants & Modifier Groups builder     |
| **Floor & QR**  | `/restaurant/tables`    | Live occupancy status, session/order counters, print-ready table tent QR card, revoke/regenerate     |
| **Team Roles**  | `/restaurant/staff`     | Invite & toggle `STAFF` and `KITCHEN` accounts with privilege-escalation guards                      |
| **Analytics**   | `/restaurant/analytics` | Database-backed revenue trends, daily order volume, top dishes & status breakdown (Recharts)         |
| **Settings**    | `/restaurant/settings`  | Tax percentage, currency, restaurant timezone, OTP toggle, public dining rules                       |

### 3. Kitchen Display System (`/kitchen`)

- **3-Column Real-Time Prep Board**: `New Confirmed` → `Preparing` → `Ready for Pickup`.
- **Urgency Elapsed Timers**: Emerald (`<10m`), Amber (`10–17m`), Pulsing Red (`>=18m` overdue alerts), plus total queue dish counts.
- **Chef-Friendly Controls**: Large `Nx` quantity badges, special instruction highlights, Socket.IO reconnect recovery, and optional Web Audio new-ticket chime.

### 4. Platform Super-Admin (`/platform-admin`)

- Platform-wide GMV, order totals, payment verification queue counter, tenant status filters (`All / Pending / Active / Suspended`), search by name or UTR reference, tenant approval/suspension, and security audit log viewer.

---

## Security & Engineering Guarantees

- **Multi-Tenant Isolation**: Every tenant endpoint enforces `requireRestaurantRole(allowedRoles)` against verified `RestaurantMember` rows; Socket.IO rooms are assigned server-side.
- **Authentication & Sessions**: Argon2id password hashing (`memoryCost: 19456`), 15m JWT access tokens, and SHA-256 hashed rotating refresh tokens with reuse revocation.
- **Server-Side Authority**: All item prices, discounts, taxes, and order state transitions execute inside `prisma.$transaction` using shared domain rules from `@swaadsetu/shared`.
- **Zero External Mandatory Dependencies**: Local SVG menu & brand assets generated via `scripts/generate-local-assets.mjs`, local file uploads, and deterministic Virtual Waiter logic.

---

## Architecture & Routes

```text
SwaadSetu/
├── apps/
│   ├── api/                 # Express 5 REST API, Socket.IO server, Prisma services
│   │   └── src/
│   │       ├── config/      # Zod env validation, Pino logger, Prisma 7 MariaDB adapter
│   │       ├── middleware/  # Auth, RBAC, tenant isolation, validation, error handler
│   │       ├── routes/      # auth, public, restaurant, kitchen, platform-admin
│   │       ├── services/    # order, otp, payment, email, audit
│   │       ├── sockets/     # Authenticated room-isolated Socket.IO server
│   │       └── utils/       # Argon2/HMAC crypto, AppError, asyncHandler
│   └── web/                 # Next.js 15 App Router frontend
│       ├── public/images/   # Original local SVG brand & menu illustrations
│       └── src/
│           ├── app/         # /, /login, /register, /r/[slug]/*, /restaurant/*, /kitchen, /platform-admin
│           ├── components/  # layout/DashboardShell, providers/AuthProvider, ui/*
│           ├── features/    # customer/DiningRoom3D, VirtualWaiterPanel, ItemCustomizationModal
│           └── lib/         # API client (401 refresh retry), Socket.IO factory, formatters
├── packages/shared/         # Single source of truth: enums, state machine, pricing, Zod schemas, Virtual Waiter
├── prisma/                  # MySQL schema, SQL migrations, idempotent seed.ts
├── scripts/                 # Asset generator, Surya Cafe menu importer, Windows MySQL helper
├── docs/                    # ARCHITECTURE, DATABASE, API, SECURITY, DEPLOYMENT
└── tests/                   # unit (Vitest), integration (Supertest), e2e (Playwright)
```

---

## Prerequisites

- **Node.js**: `>=22.12.0` (`.node-version` specifies `22.23.5` for `fnm`/`nvm`)
- **npm**: `10+`
- **Database**: Docker & Docker Compose (`mysql:8.4`) **or** local MySQL `8.0+`

---

## Quick Start (Local Development)

### 1. Install Dependencies & Build Shared Package

```bash
npm install
npm run build --workspace=@swaadsetu/shared
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Update the secrets in `.env` (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `TABLE_SESSION_SECRET`, `OTP_HMAC_SECRET`, `CSRF_SECRET`) with random 32+ character strings.

### 3. Start MySQL

Using Docker Compose (port `3306`):

```bash
docker compose up -d
```

_(Set `DATABASE_URL` and `DB_PORT` in `.env` to `3306` for Docker Compose, or keep `3307` if using the isolated Windows MySQL 8.0 helper `scripts/local-mysql.ps1`.)_

### 4. Generate Prisma Client, Run Migrations & Seed Data

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 5. Start Development Servers

```bash
npm run dev
```

- **Main Platform (`/`):** `http://localhost:3000`
- **REST API & Socket.IO:** `http://localhost:4000`
- **Seeded Guest Table QR Link:** `http://localhost:3000/r/the-swaad-house?t=demo-t01-swaad-house`

---

## Development Demo Credentials

> **Development Only:** `prisma/seed.ts` refuses to run when `NODE_ENV=production`.

| Role                 | Email                    | Password           |
| -------------------- | ------------------------ | ------------------ |
| Platform Super Admin | `admin@swaadsetu.dev`    | `AdminPass!2026`   |
| Restaurant Owner     | `owner@swaadhouse.dev`   | `OwnerPass!2026`   |
| Front-Desk Staff     | `staff@swaadhouse.dev`   | `StaffPass!2026`   |
| Kitchen Staff        | `kitchen@swaadhouse.dev` | `KitchenPass!2026` |

---

## Testing & Quality Gates

```bash
# Formatting, Linting & TypeScript
npm run format:check
npm run lint
npm run typecheck

# Production build (shared + api + web)
npm run build

# Automated test suites
npm run test:unit          # Vitest domain unit tests (pricing, state machine, Virtual Waiter)
npm run test:integration   # Supertest API & Socket.IO integration tests
npm run test:e2e           # Playwright full-stack browser workflows
```

---

## Documentation Index

| Document                                       | Focus                                                          |
| ---------------------------------------------- | -------------------------------------------------------------- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Monorepo structure, shared logic, order flow, tenant isolation |
| [`docs/DATABASE.md`](docs/DATABASE.md)         | MySQL schema relationships, constraints, and indexes           |
| [`docs/API.md`](docs/API.md)                   | `/api/v1` endpoints, request envelopes, Socket.IO contracts    |
| [`docs/SECURITY.md`](docs/SECURITY.md)         | Auth, RBAC, HMAC OTP, QR token rotation, hardening notes       |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)     | Production environment checklist and build steps               |

---

## Assets & License Notice

All brand logos, cover artwork, and menu dish illustrations in `apps/web/public/images/` are original local SVG assets generated specifically for **SwaadSetu** via `scripts/generate-local-assets.mjs` (zero paid or external food image APIs).
