# SwaadSetu Database Design

SwaadSetu uses **MySQL 8.4 LTS** (or MySQL 8.0+) with **Prisma ORM 7.10.1** configured via `prisma.config.ts` and `@prisma/adapter-mariadb`.

## Core Entities

- **Identity & Access**: `User`, `RefreshToken`, `RestaurantMember`
- **Tenant & Configuration**: `Restaurant`, `RestaurantSettings`
- **Dining Floor & Sessions**: `DiningTable`, `TableSession`
- **Catalog**: `MenuCategory`, `MenuItem`, `MenuVariant`, `ModifierGroup`, `ModifierOption`
- **Orders & Audit Trail**: `Order`, `OrderItem`, `OrderItemModifier`, `OrderStatusHistory`
- **Verification & Settlement**: `OtpVerification`, `Payment`, `Review`, `Notification`, `AuditLog`

## Key Constraints & Design Rules

1. **Monetary Precision**: Prices, deltas, taxes, and totals use `DECIMAL(10, 2)` and `DECIMAL(5, 2)` in MySQL—never floating-point columns.
2. **Historical Snapshots**: `OrderItem` and `OrderItemModifier` store `itemNameSnapshot`, `variantNameSnapshot`, `basePriceSnapshot`, `unitPriceSnapshot`, `lineTotal`, and `priceDeltaSnapshot`. Editing or archiving menu prices later never alters existing order bills.
3. **Idempotency & Uniqueness**:
   - `Order` has `@@unique([restaurantId, idempotencyKey])` and `@@unique([restaurantId, orderNumber])`.
   - `Review` has `orderId @unique` to guarantee at most one review per served order.
   - `DiningTable` has `qrToken @unique` and `@@unique([restaurantId, tableNumber])`.
4. **Soft Archival**: Categories and menu items use `isArchived` rather than hard deletion so historical `OrderItem` references remain intact.
5. **UTC Storage**: All `DateTime` columns are persisted in UTC and formatted according to `RestaurantSettings.timezone`.

## Migrations & Seeding

```bash
# Generate Prisma Client
npm run db:generate

# Create/apply development migration
npm run db:migrate

# Apply migrations in production/CI
npm run db:migrate:deploy

# Seed demo restaurant ("The Swaad House") in development
npm run db:seed
```
