# SwaadSetu

**Har Table Par, Ek Naya Swaad Experience.**

SwaadSetu is a full-stack, multi-tenant digital restaurant ordering and kitchen operations platform built with Next.js (App Router), Express.js, Prisma ORM 7, MySQL 8, and Socket.IO.

---

## Key Capabilities

- **Public Marketing Website (`/`)**: Product introduction, interactive platform showcase, onboarding plans, FAQ, and direct entry to **Register Restaurant** (`/register`) and **Sign In** (`/login`).
- **QR Table Entry & 3D Interactive Dining Room (`/r/[restaurantSlug]`)**:
  - Opaque table QR verification and expiring `TableSession` creation.
  - WebGL **3D Digital Dining Room** (`Three.js`) with clickable cuisine stations, ambience switcher, guided Chef's 3D Tour, floor radar mini-map, craving flights, and station tasting tray.
  - Rule-based **Virtual Waiter** using live restaurant menu data (never fabricates ingredients or allergens).
  - Mobile-first menu grid with category tabs, dietary filters (`VEG`, `NON_VEG`, `VEGAN`, `JAIN`, `GLUTEN_FREE`), search, variants, and required/optional modifier groups.
  - Server-synced cart breakdown, OTP phone verification (`OTP_MODE=dev` logs OTP in API server console; `OTP_MODE=sms` requires configured SMS adapter), and idempotent transactional order placement.
  - Live order tracking (`/r/[restaurantSlug]/track/[orderId]`) over authenticated Socket.IO with HTTP recovery, printable itemized bill, and post-service (`SERVED`) feedback.
- **Restaurant Operations Dashboard (`/restaurant/**`)**:
  - Paid onboarding verification gate (`PENDING` restaurants submit plan & payment/UTR reference; Super Admin approves to unlock operations).
  - Live overview KPIs, table pulse grid, and real-time notification feed computed in the restaurant's configured timezone.
  - Orders Desk with status filter pills, 5-stage progress strips, Approve, Reject (with reason), Cancel, Mark Served, and Cash-at-Counter payment recording.
  - Menu Studio with category reordering, local image uploads, portion variants, modifier groups, and instant stock toggles.
  - Floor & QR Studio (create/edit/deactivate tables, occupancy cards, print-ready table tent QR, regenerate or revoke QR tokens).
  - Team Roles (`OWNER`, `STAFF`, `KITCHEN`) without privilege escalation.
  - Database-backed analytics charts (revenue by day, orders by day, top items, status distribution) via Recharts.
- **Kitchen Display System (`/kitchen`)**: 3-column live prep board (`New Confirmed`, `Preparing`, `Ready for Pickup`) with urgency-colored elapsed timers, optional new-ticket sound chime, and reconnect sync.
- **Platform Super-Admin (`/platform-admin`)**: Verify onboarding payments, approve or suspend tenant restaurants, view platform metrics, and inspect audit logs.

---

## Technology Stack

- **Monorepo**: npm workspaces (`apps/web`, `apps/api`, `packages/shared`)
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Radix UI primitives, Lucide React, Framer Motion, Recharts, Socket.IO Client, Sonner
- **Backend**: Node.js 22 LTS (`>=22.12`), Express 5, TypeScript, Zod, Argon2id, JWT + rotating refresh tokens, Socket.IO, QRCode, Multer, Nodemailer, Pino
- **Database**: MySQL 8.4 LTS (Docker) / MySQL 8.0+ (local), Prisma ORM 7.10.1 (`@prisma/adapter-mariadb`)
- **Testing**: Vitest (unit + Supertest API integration), Playwright (E2E)

---

## Prerequisites

- **Node.js**: `>=22.12.0` (a `.node-version` file specifying `22.23.5` is included for `fnm`/`nvm`)
- **npm**: `10+`
- **Database**: Docker & Docker Compose (for `mysql:8.4`) **or** local MySQL 8.0+

---

## Quick Start (Local Development)

### 1. Install Dependencies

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

_(Update `DATABASE_URL` and `DB_PORT` in `.env` to `3306` if using Docker Compose, or keep `3307` if using the isolated Windows MySQL 8.0 helper `scripts/local-mysql.ps1`.)_

### 4. Generate Prisma Client, Run Migrations, and Seed Demo Data

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 5. Run Both Apps in Development Mode

```bash
npm run dev
```

- **Web App**: http://localhost:3000
- **API Server**: http://localhost:4000
- **Demo Customer Table QR Link**: http://localhost:3000/r/the-swaad-house?t=demo-t01-swaad-house

---

## Development Demo Credentials

> **Development Only:** `prisma/seed.ts` refuses to run when `NODE_ENV=production`.

| Role                 | Email                    | Password           |
| -------------------- | ------------------------ | ------------------ |
| Platform Super Admin | `admin@swaadsetu.dev`    | `AdminPass!2026`   |
| Restaurant Owner     | `owner@swaadhouse.dev`   | `OwnerPass!2026`   |
| Restaurant Manager   | `manager@swaadhouse.dev` | `ManagerPass!2026` |
| Front-Desk Staff     | `staff@swaadhouse.dev`   | `StaffPass!2026`   |
| Kitchen Staff        | `kitchen@swaadhouse.dev` | `KitchenPass!2026` |

---

## Testing & Build Commands

```bash
# TypeScript & Linting
npm run typecheck
npm run lint

# Unit tests
npm run test:unit

# API & Socket.IO integration tests (requires running MySQL & seeded DB)
npm run test:integration

# Production build
npm run build

# End-to-End Playwright tests
npm run test:e2e
```

---

## Third-Party Assets & Licensing

All brand logos, cover artwork, and menu dish illustrations in `apps/web/public/images/` are original local SVG assets generated specifically for SwaadSetu via `scripts/generate-local-assets.mjs` (MIT/project-owned, zero external food image APIs).
