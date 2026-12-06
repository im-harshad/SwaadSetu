<div align="center">

<br />

# 🍽️ SWAADSETU

### **Har Table Par, Ek Naya Swaad Experience.**

**Turn Every Restaurant Table into an Interactive 3D Dining Pavilion.**  
_No static PDFs. No awkward waits. Just seamless hospitality from table QR scan to kitchen pass._

<p>
  <img src="https://img.shields.io/badge/3D_Dining_Room-Three.js_WebGL-9A3412?style=for-the-badge" alt="3D Dining Room" />
  <img src="https://img.shields.io/badge/Virtual_Waiter-100%25_Menu_Grounded-D97706?style=for-the-badge" alt="Virtual Waiter" />
  <img src="https://img.shields.io/badge/Kitchen_Sync-Real--Time_Socket.IO-15803D?style=for-the-badge" alt="Real-Time Socket" />
  <img src="https://img.shields.io/badge/Multi--Tenant-Enterprise_RBAC-1C1917?style=for-the-badge" alt="Multi-Tenant RBAC" />
</p>

<p>
  <a href="#-why-restaurants-switch-to-swaadsetu">Why SwaadSetu</a> •
  <a href="#-signature-experiences">Product Showcase</a> •
  <a href="#-from-table-to-kitchen-in-seconds">Live Journey</a> •
  <a href="#-built-for-every-role">Roles & Control</a> •
  <a href="#%EF%B8%8F-developer-setup--commands">Quick Start</a>
</p>

<br />

</div>

---

## ✨ Why Restaurants Switch to SwaadSetu

Guests are tired of pinching and zooming blurry PDF menus—and kitchens lose time chasing misplaced tickets and out-of-stock confusion. **SwaadSetu** (_"Swaad"_ = Taste · _"Setu"_ = Bridge) turns your dining floor into a living digital hospitality experience.

| Today's Static QR Menus                                     | **The SwaadSetu Experience**                                                      |
| :---------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| 📄 Flat, hard-to-read PDF lists on mobile                   | 🏛️ **Walkable 3D Dining Room** with glowing cuisine stations & brass turntables   |
| 🤷 Staff stretched thin answering dietary & spice questions | 🤖 **Virtual Waiter** trained on your real ingredients, allergens & budget        |
| 🔔 Missed orders & manual billing errors                    | ⚡ **Instant Socket.IO Sync** from Front-Desk approval straight to Kitchen KDS    |
| 🖨️ Unsecure public links anyone can spoof                   | 🔐 **Revocable Table QR Tokens** + OTP checkout + strict per-restaurant isolation |

---

## 🎯 Signature Experiences

### 1. 🏛️ Step Inside a 3D Digital Dining Pavilion

Guests scan the table QR code and immediately roam an atmospheric WebGL **3D Dining Room** built in the browser—no app download required.

- **Mood & Lighting Control:** Switch dining room ambience on the fly.
- **Chef's 3D Tour & Craving Flights:** Guide indecisive guests straight to signature stations and chef favorites in one tap.
- **Floor Radar & Station Tasting Tray:** Navigate across cuisines visually, inspect dish cards, customize portion sizes & add-ons, and add straight to cart.

### 2. 🤖 A Virtual Waiter Guests Actually Trust

> _"Show me spicy vegetarian starters under ₹300"_ · _"What's gluten-free and mild?"_ · _"Pair something with biryani"_

Our rule-based **Virtual Waiter** queries live kitchen availability, spice levels, dietary tags (`Veg`, `Non-Veg`, `Vegan`, `Jain`, `Gluten-Free`), and allergen notes—delivering helpful pairings **without ever hallucinating ingredients or paid AI API costs**.

### 3. 🧑‍🍳 High-Contrast Kitchen Display System (KDS)

Built for fast-moving hot passes, not messy paper printers:

- Live 3-column dispatch board (**New Confirmed** → **Preparing** → **Ready for Pickup**)
- Color-coded urgency timers (**On Pace** · **Watch** · **Overdue**) + optional audio chime
- Bold quantity badges, custom modifier callouts, and zero-refresh real-time sync

### 4. 📊 Command Center for Owners & Front Desk

Run your entire floor from one calm workspace:

- **Orders Desk:** Visual 5-stage ticket pipelines, one-click approve/reject, runner pickup alerts, and counter cash settlement
- **Menu Studio:** Instant `Sold Out` switches, category ordering, portion variants, add-on modifier builders, and local image uploads
- **Floor & QR Studio:** Live table occupancy cards and executive **print-ready QR table tent cards** with instant token revocation
- **Revenue Analytics:** Real MySQL-backed charts tracking daily sales, top sellers, and order flow in your restaurant's timezone

---

## 🔄 From Table to Kitchen in Seconds

```mermaid
flowchart LR
    T["📱 Guest Scans Table QR"] --> R["🏛️ Explores 3D Room & Virtual Waiter"]
    R --> C["🛒 Customizes Dish & Verifies OTP"]
    C --> F["✅ Front Desk Approves Ticket"]
    F --> K["🔥 Kitchen Fires & Marks Ready"]
    K --> S["🧾 Served + Live Bill & 5★ Review"]
```

---

## 🔐 Built for Every Role

SwaadSetu launches new restaurants through a verified **Paid Onboarding Workflow**—owners register, submit onboarding payment verification, and Platform Super-Admins unlock live operations cleanly across **three focused hospitality roles**:

- 👑 **Restaurant Owner** — Controls menus, portion variants, QR table tents, staff invites, tax/OTP rules, and live revenue analytics.
- 🧑‍💼 **Front-Desk Staff** — Approves incoming table tickets, manages runner handoffs, and settles counter payments.
- 👨‍🍳 **Kitchen Staff** — Focuses purely on the dark-mode Kitchen Display System to cook and dispatch dishes on time.

---

<details>
<summary><strong>🛠️ Developer Setup, Tech Stack & Verification Commands (Expand)</strong></summary>

<br />

### Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Three.js, Framer Motion, Recharts, Radix UI, Lucide Icons, Socket.IO Client
- **Backend:** Node.js 22+, Express 5, Zod, Argon2id, Rotating Refresh JWTs, HMAC-SHA256 OTPs, Socket.IO, QRCode, Multer, Nodemailer, Pino
- **Database:** MySQL 8.4 LTS / 8.0+ with Prisma ORM 7.10 (`@prisma/adapter-mariadb`)
- **Quality & QA:** ESLint, Prettier, Strict TypeScript, Vitest (Unit), Supertest (API + Socket Integration), Playwright (Full-Stack E2E)

### Quick Start

```bash
# 1. Install dependencies & build shared domain package
npm install
npm run build --workspace=@swaadsetu/shared

# 2. Configure environment variables
cp .env.example .env

# 3. Start MySQL (Docker Compose on 3306, or local MySQL helper on 3307)
docker compose up -d

# 4. Run Prisma client generation, migrations & demo seed
npm run db:generate
npm run db:migrate
npm run db:seed

# 5. Launch Web (http://localhost:3000) & API (http://localhost:4000)
npm run dev
```

### Demo Accounts _(Development Seed Only)_

| Role                 | Email                    | Password           |
| -------------------- | ------------------------ | ------------------ |
| Platform Super Admin | `admin@swaadsetu.dev`    | `AdminPass!2026`   |
| Restaurant Owner     | `owner@swaadhouse.dev`   | `OwnerPass!2026`   |
| Front-Desk Staff     | `staff@swaadhouse.dev`   | `StaffPass!2026`   |
| Kitchen Staff        | `kitchen@swaadhouse.dev` | `KitchenPass!2026` |

### Quality Gates

```bash
npm run format:check && npm run lint && npm run typecheck && npm run build
npm run test:unit && npm run test:integration && npm run test:e2e
```

### Documentation

[`Architecture`](docs/ARCHITECTURE.md) · [`Database Schema`](docs/DATABASE.md) · [`REST & Socket API`](docs/API.md) · [`Security Model`](docs/SECURITY.md) · [`Deployment`](docs/DEPLOYMENT.md)

</details>

---

<div align="center">

**SwaadSetu** · _Crafted for Modern Indian Hospitality_

</div>
