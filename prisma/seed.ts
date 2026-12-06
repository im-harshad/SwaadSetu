import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

if (process.env.NODE_ENV === "production") {
  throw new Error("Seed script is strictly for development/demo and must never run in production.");
}

const url = new URL(process.env.DATABASE_URL!);
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: Number(url.port || 3307),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  connectionLimit: 5,
});

const prisma = new PrismaClient({ adapter });

async function hashPw(pw: string) {
  return argon2.hash(pw, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

async function main() {
  console.info("Seeding SwaadSetu development database...");

  // 1. Platform Super Admin
  const adminPw = await hashPw("AdminPass!2026");
  await prisma.user.upsert({
    where: { email: "admin@swaadsetu.dev" },
    update: { name: "SwaadSetu Platform Admin", platformRole: "SUPER_ADMIN", isActive: true },
    create: {
      email: "admin@swaadsetu.dev",
      name: "SwaadSetu Platform Admin",
      phone: "+919800000001",
      passwordHash: adminPw,
      platformRole: "SUPER_ADMIN",
      isActive: true,
    },
  });

  // 2. Demo Restaurant: The Swaad House
  const restaurant = await prisma.restaurant.upsert({
    where: { slug: "the-swaad-house" },
    update: {
      name: "The Swaad House",
      status: "ACTIVE",
      onboardingPaymentStatus: "VERIFIED",
      onboardingPaymentRef: "SEED-VERIFIED-001",
      onboardingPaidAt: new Date(),
      cuisineType: "Modern Indian & Regional Classics",
      welcomeMessage:
        "Namaste! Welcome to The Swaad House. Explore freshly prepared regional classics, customize to your taste, and track your meal live from your table.",
      logoUrl: "/images/brand/swaad-house-logo.svg",
      coverImageUrl: "/images/brand/swaad-house-cover.svg",
    },
    create: {
      name: "The Swaad House",
      slug: "the-swaad-house",
      description:
        "A contemporary Indian kitchen celebrating slow-simmered curries, tandoor craftsmanship, and crisp seasonal chaats.",
      welcomeMessage:
        "Namaste! Welcome to The Swaad House. Explore freshly prepared regional classics, customize to your taste, and track your meal live from your table.",
      cuisineType: "Modern Indian & Regional Classics",
      logoUrl: "/images/brand/swaad-house-logo.svg",
      coverImageUrl: "/images/brand/swaad-house-cover.svg",
      address: "14, Connaught Heritage Lane, Indiranagar, Bengaluru 560038",
      phone: "+918041234567",
      email: "hello@swaadhouse.dev",
      status: "ACTIVE",
      planName: "SwaadSetu Pro",
      onboardingFeeAmount: "4999.00",
      onboardingPaymentStatus: "VERIFIED",
      onboardingPaymentRef: "SEED-VERIFIED-001",
      onboardingPaidAt: new Date(),
      settings: {
        create: {
          timezone: "Asia/Kolkata",
          currency: "INR",
          taxRatePercent: "5.00",
          taxLabel: "GST",
          isAcceptingOrders: true,
          requireOtpForOrders: true,
          allowCashAtCounter: true,
          allowOnlinePayment: false,
          estimatedPrepBaseMins: 15,
          openingHoursText: "Daily · 11:30 AM – 11:00 PM IST",
        },
      },
    },
  });

  // Ensure settings exist if upserted
  await prisma.restaurantSettings.upsert({
    where: { restaurantId: restaurant.id },
    update: {},
    create: {
      restaurantId: restaurant.id,
      timezone: "Asia/Kolkata",
      currency: "INR",
      taxRatePercent: "5.00",
      taxLabel: "GST",
      isAcceptingOrders: true,
      requireOtpForOrders: true,
      allowCashAtCounter: true,
      allowOnlinePayment: false,
      estimatedPrepBaseMins: 15,
      openingHoursText: "Daily · 11:30 AM – 11:00 PM IST",
    },
  });

  // 3. Restaurant Team Members
  const teamSpecs = [
    {
      email: "owner@swaadhouse.dev",
      name: "Aarav Deshmukh",
      phone: "+919800000101",
      pass: "OwnerPass!2026",
      role: "OWNER" as const,
    },
    {
      email: "manager@swaadhouse.dev",
      name: "Meera Nair",
      phone: "+919800000102",
      pass: "ManagerPass!2026",
      role: "MANAGER" as const,
    },
    {
      email: "staff@swaadhouse.dev",
      name: "Rohan Verma",
      phone: "+919800000103",
      pass: "StaffPass!2026",
      role: "STAFF" as const,
    },
    {
      email: "kitchen@swaadhouse.dev",
      name: "Chef Vikram Kulkarni",
      phone: "+919800000104",
      pass: "KitchenPass!2026",
      role: "KITCHEN" as const,
    },
  ];

  const memberUsers: Record<string, string> = {};
  for (const spec of teamSpecs) {
    const hash = await hashPw(spec.pass);
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: { name: spec.name, isActive: true },
      create: {
        email: spec.email,
        name: spec.name,
        phone: spec.phone,
        passwordHash: hash,
        platformRole: "USER",
        isActive: true,
      },
    });
    memberUsers[spec.role] = user.id;

    await prisma.restaurantMember.upsert({
      where: {
        restaurantId_userId: { restaurantId: restaurant.id, userId: user.id },
      },
      update: { role: spec.role, isActive: true },
      create: {
        restaurantId: restaurant.id,
        userId: user.id,
        role: spec.role,
        isActive: true,
      },
    });
  }

  // 4. Dining Tables (T-01 .. T-05)
  const tableSpecs = [
    { tableNumber: "T-01", label: "Window Table 1", capacity: 2, qrToken: "demo-t01-swaad-house" },
    {
      tableNumber: "T-02",
      label: "Courtyard Table 2",
      capacity: 4,
      qrToken: "demo-t02-swaad-house",
    },
    { tableNumber: "T-03", label: "Family Booth 3", capacity: 6, qrToken: "demo-t03-swaad-house" },
    { tableNumber: "T-04", label: "Terrace Table 4", capacity: 4, qrToken: "demo-t04-swaad-house" },
    { tableNumber: "T-05", label: "Chef Counter 5", capacity: 2, qrToken: "demo-t05-swaad-house" },
  ];

  const tables: Record<string, string> = {};
  for (const t of tableSpecs) {
    const tbl = await prisma.diningTable.upsert({
      where: {
        restaurantId_tableNumber: { restaurantId: restaurant.id, tableNumber: t.tableNumber },
      },
      update: { label: t.label, capacity: t.capacity, isActive: true },
      create: {
        restaurantId: restaurant.id,
        tableNumber: t.tableNumber,
        label: t.label,
        capacity: t.capacity,
        qrToken: t.qrToken,
        qrVersion: 1,
        isActive: true,
      },
    });
    tables[t.tableNumber] = tbl.id;
  }

  // 5. Menu Categories & Items (seed only if categories don't exist yet for idempotency)
  const existingCategories = await prisma.menuCategory.count({
    where: { restaurantId: restaurant.id },
  });

  if (existingCategories === 0) {
    const starters = await prisma.menuCategory.create({
      data: {
        restaurantId: restaurant.id,
        name: "Starters & Chaats",
        description: "Crisp street-inspired plates and smoky tandoor appetizers.",
        sortOrder: 1,
      },
    });
    const mains = await prisma.menuCategory.create({
      data: {
        restaurantId: restaurant.id,
        name: "Signature Mains",
        description: "Slow-simmered curries and rich regional gravies.",
        sortOrder: 2,
      },
    });
    const breads = await prisma.menuCategory.create({
      data: {
        restaurantId: restaurant.id,
        name: "Artisan Breads & Rice",
        description: "Tandoor-baked flatbreads and fragrant basmati preparations.",
        sortOrder: 3,
      },
    });
    const beverages = await prisma.menuCategory.create({
      data: {
        restaurantId: restaurant.id,
        name: "Beverages",
        description: "House-churned lassi, spiced coolers, and artisanal chai.",
        sortOrder: 4,
      },
    });
    const desserts = await prisma.menuCategory.create({
      data: {
        restaurantId: restaurant.id,
        name: "Desserts",
        description: "Traditional Indian sweets finished with warm saffron and nuts.",
        sortOrder: 5,
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: starters.id,
        name: "Crispy Palak Patta Chaat",
        description:
          "Flash-crisped baby spinach leaves topped with chilled spiced yogurt, tamarind glaze, mint chutney, and pomegranate pearls.",
        price: "240.00",
        imageUrl: "/images/menu/palak-chaat.svg",
        dietaryTag: "VEG",
        isVeg: true,
        isAvailable: true,
        isPopular: true,
        prepTimeMinutes: 10,
        spiceLevel: "MEDIUM",
        allergens: "Dairy",
        ingredients: "Spinach, chickpea flour, yogurt, tamarind, mint, pomegranate, chaat masala",
        sortOrder: 1,
        modifierGroups: {
          create: [
            {
              restaurantId: restaurant.id,
              name: "Chutney Preference",
              isRequired: true,
              minSelections: 1,
              maxSelections: 1,
              sortOrder: 1,
              options: {
                create: [
                  {
                    restaurantId: restaurant.id,
                    name: "Balanced Sweet & Tangy",
                    priceDelta: "0.00",
                    sortOrder: 1,
                  },
                  {
                    restaurantId: restaurant.id,
                    name: "Extra Spicy Mint",
                    priceDelta: "0.00",
                    sortOrder: 2,
                  },
                ],
              },
            },
            {
              restaurantId: restaurant.id,
              name: "Add-ons",
              isRequired: false,
              minSelections: 0,
              maxSelections: 2,
              sortOrder: 2,
              options: {
                create: [
                  {
                    restaurantId: restaurant.id,
                    name: "Extra Sev Crunch",
                    priceDelta: "30.00",
                    sortOrder: 1,
                  },
                  {
                    restaurantId: restaurant.id,
                    name: "Extra Pomegranate",
                    priceDelta: "40.00",
                    sortOrder: 2,
                  },
                ],
              },
            },
          ],
        },
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: starters.id,
        name: "Smoked Tandoori Paneer Tikka",
        description:
          "Char-grilled cottage cheese cubes marinated in hung curd, Kashmiri chili, and roasted carom seeds.",
        price: "340.00",
        imageUrl: "/images/menu/paneer-tikka.svg",
        dietaryTag: "VEG",
        isVeg: true,
        isAvailable: true,
        isPopular: true,
        prepTimeMinutes: 15,
        spiceLevel: "MEDIUM",
        allergens: "Dairy",
        ingredients: "Paneer, hung curd, Kashmiri chili, bell peppers, red onion, mustard oil",
        sortOrder: 2,
        variants: {
          create: [
            {
              restaurantId: restaurant.id,
              name: "6 Pieces (Regular)",
              priceDelta: "0.00",
              isDefault: true,
              sortOrder: 1,
            },
            {
              restaurantId: restaurant.id,
              name: "10 Pieces (Shareable)",
              priceDelta: "150.00",
              isDefault: false,
              sortOrder: 2,
            },
          ],
        },
        modifierGroups: {
          create: [
            {
              restaurantId: restaurant.id,
              name: "Spice Level",
              isRequired: true,
              minSelections: 1,
              maxSelections: 1,
              sortOrder: 1,
              options: {
                create: [
                  { restaurantId: restaurant.id, name: "Mild", priceDelta: "0.00", sortOrder: 1 },
                  { restaurantId: restaurant.id, name: "Medium", priceDelta: "0.00", sortOrder: 2 },
                  {
                    restaurantId: restaurant.id,
                    name: "Extra Spicy",
                    priceDelta: "0.00",
                    sortOrder: 3,
                  },
                ],
              },
            },
          ],
        },
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: starters.id,
        name: "Bhatti Chicken Seekh",
        description:
          "Minced spiced chicken skewers roasted over live charcoal and brushed with herb butter.",
        price: "380.00",
        imageUrl: "/images/menu/chicken-seekh.svg",
        dietaryTag: "NON_VEG",
        isVeg: false,
        isAvailable: true,
        isPopular: false,
        prepTimeMinutes: 16,
        spiceLevel: "SPICY",
        allergens: "Dairy (butter glaze)",
        ingredients: "Minced chicken, ginger, garlic, green chili, coriander, butter",
        sortOrder: 3,
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: mains.id,
        name: "Old Delhi Butter Chicken",
        description:
          "Charred tandoori chicken simmered in a velvety heirloom tomato, fenugreek, and cultured butter gravy.",
        price: "460.00",
        imageUrl: "/images/menu/butter-chicken.svg",
        dietaryTag: "NON_VEG",
        isVeg: false,
        isAvailable: true,
        isPopular: true,
        prepTimeMinutes: 18,
        spiceLevel: "MILD",
        allergens: "Dairy, Cashew",
        ingredients: "Chicken tikka, vine tomatoes, butter, cream, kasuri methi, cardamom",
        sortOrder: 1,
        variants: {
          create: [
            {
              restaurantId: restaurant.id,
              name: "Half Portion",
              priceDelta: "0.00",
              isDefault: true,
              sortOrder: 1,
            },
            {
              restaurantId: restaurant.id,
              name: "Full Portion",
              priceDelta: "220.00",
              isDefault: false,
              sortOrder: 2,
            },
          ],
        },
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: mains.id,
        name: "24-Hour Dal Swaad Makhani",
        description:
          "Whole black lentils slow-simmered overnight over dying embers with vine-ripened tomato puree and white butter.",
        price: "390.00",
        imageUrl: "/images/menu/dal-makhani.svg",
        dietaryTag: "VEG",
        isVeg: true,
        isAvailable: true,
        isPopular: true,
        prepTimeMinutes: 12,
        spiceLevel: "MILD",
        allergens: "Dairy",
        ingredients: "Black urad dal, red kidney beans, tomato puree, butter, cream, ginger",
        sortOrder: 2,
        modifierGroups: {
          create: [
            {
              restaurantId: restaurant.id,
              name: "Richness Add-ons",
              isRequired: false,
              minSelections: 0,
              maxSelections: 2,
              sortOrder: 1,
              options: {
                create: [
                  {
                    restaurantId: restaurant.id,
                    name: "Extra White Butter Dollop",
                    priceDelta: "45.00",
                    sortOrder: 1,
                  },
                  {
                    restaurantId: restaurant.id,
                    name: "Smoked Garlic Tadka",
                    priceDelta: "40.00",
                    sortOrder: 2,
                  },
                ],
              },
            },
          ],
        },
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: mains.id,
        name: "Jain Paneer Lababdar",
        description:
          "Prepared without onion or garlic — soft paneer cubes in a rich cashew-tomato gravy scented with green cardamom.",
        price: "410.00",
        imageUrl: "/images/menu/paneer-lababdar.svg",
        dietaryTag: "JAIN",
        isVeg: true,
        isAvailable: true,
        isPopular: false,
        prepTimeMinutes: 14,
        spiceLevel: "MILD",
        allergens: "Dairy, Tree Nuts (Cashew)",
        ingredients: "Paneer, tomato, cashew, cream, cardamom, kasuri methi",
        sortOrder: 3,
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: mains.id,
        name: "Konkan Prawn Moilee (Seasonal)",
        description:
          "Wild-caught prawns gently poached in coconut milk with curry leaves, kokum, and mustard seeds.",
        price: "560.00",
        imageUrl: "/images/menu/prawn-moilee.svg",
        dietaryTag: "NON_VEG",
        isVeg: false,
        isAvailable: true,
        isSoldOut: true, // Intentionally sold out for testing & showcase
        isPopular: false,
        prepTimeMinutes: 20,
        spiceLevel: "MEDIUM",
        allergens: "Shellfish",
        ingredients: "Prawns, coconut milk, curry leaves, turmeric, kokum",
        sortOrder: 4,
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: breads.id,
        name: "Garlic & Coriander Butter Naan",
        description:
          "Hand-stretched leavened flatbread blistered in the clay tandoor and finished with roasted garlic butter.",
        price: "95.00",
        imageUrl: "/images/menu/garlic-naan.svg",
        dietaryTag: "VEG",
        isVeg: true,
        isAvailable: true,
        isPopular: true,
        prepTimeMinutes: 8,
        spiceLevel: "NONE",
        allergens: "Gluten, Dairy",
        ingredients: "Refined flour, yogurt, garlic, coriander, butter",
        sortOrder: 1,
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: breads.id,
        name: "Subz Dum Biryani",
        description:
          "Aged basmati rice layered with seasonal vegetables, saffron milk, crispy onions, and mint, sealed in dum.",
        price: "370.00",
        imageUrl: "/images/menu/veg-biryani.svg",
        dietaryTag: "VEG",
        isVeg: true,
        isAvailable: true,
        isPopular: true,
        prepTimeMinutes: 18,
        spiceLevel: "MEDIUM",
        allergens: "Dairy (ghee, raita)",
        ingredients: "Basmati rice, seasonal vegetables, saffron, mint, ghee, whole spices",
        sortOrder: 2,
        modifierGroups: {
          create: [
            {
              restaurantId: restaurant.id,
              name: "Accompaniments",
              isRequired: false,
              minSelections: 0,
              maxSelections: 2,
              sortOrder: 1,
              options: {
                create: [
                  {
                    restaurantId: restaurant.id,
                    name: "Burhani Garlic Raita",
                    priceDelta: "55.00",
                    sortOrder: 1,
                  },
                  {
                    restaurantId: restaurant.id,
                    name: "Mirchi Ka Salan",
                    priceDelta: "65.00",
                    sortOrder: 2,
                  },
                ],
              },
            },
          ],
        },
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: beverages.id,
        name: "Kesar Mango Lassi",
        description:
          "Thick churned curd blended with Alphonso mango pulp, saffron strands, and crushed pistachios.",
        price: "160.00",
        imageUrl: "/images/menu/mango-lassi.svg",
        dietaryTag: "VEG",
        isVeg: true,
        isAvailable: true,
        isPopular: true,
        prepTimeMinutes: 5,
        spiceLevel: "NONE",
        allergens: "Dairy, Pistachio",
        ingredients: "Curd, Alphonso mango, saffron, sugar, pistachio",
        sortOrder: 1,
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: beverages.id,
        name: "Kokum & Roasted Cumin Cooler",
        description:
          "Refreshing coastal kokum infusion balanced with roasted cumin, black salt, and sparkling water.",
        price: "140.00",
        imageUrl: "/images/menu/kokum-cooler.svg",
        dietaryTag: "VEGAN",
        isVeg: true,
        isAvailable: true,
        isPopular: false,
        prepTimeMinutes: 5,
        spiceLevel: "NONE",
        allergens: "None reported",
        ingredients: "Kokum extract, roasted cumin, black salt, lime, sparkling water",
        sortOrder: 2,
      },
    });

    await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId: desserts.id,
        name: "Warm Gulab Jamun with Rabri",
        description:
          "Soft khoya dumplings steeped in cardamom rose syrup, served over chilled reduced-milk rabri.",
        price: "190.00",
        imageUrl: "/images/menu/gulab-jamun.svg",
        dietaryTag: "VEG",
        isVeg: true,
        isAvailable: true,
        isPopular: true,
        prepTimeMinutes: 8,
        spiceLevel: "NONE",
        allergens: "Dairy, Gluten",
        ingredients: "Khoya, cardamom, rose water, sugar syrup, milk, pistachio",
        sortOrder: 1,
      },
    });
  }

  // 6. Seed realistic sample orders if none exist yet
  const existingOrders = await prisma.order.count({
    where: { restaurantId: restaurant.id },
  });

  if (existingOrders === 0) {
    const sampleItems = await prisma.menuItem.findMany({
      where: { restaurantId: restaurant.id },
      orderBy: { sortOrder: "asc" },
    });
    const dal = sampleItems.find((i) => i.name.includes("Dal")) ?? sampleItems[0]!;
    const naan = sampleItems.find((i) => i.name.includes("Naan")) ?? sampleItems[1]!;
    const lassi = sampleItems.find((i) => i.name.includes("Lassi")) ?? sampleItems[2]!;

    // Completed served order (with paid cash payment & review)
    const servedOrder = await prisma.order.create({
      data: {
        restaurantId: restaurant.id,
        tableId: tables["T-01"]!,
        orderNumber: "SS-DEMO-1001",
        idempotencyKey: "seed-demo-order-1001",
        customerName: "Ananya Rao",
        customerPhone: "+919876500001",
        status: "SERVED",
        subtotal: "645.00",
        discountAmount: "0.00",
        taxRatePercent: "5.00",
        taxAmount: "32.25",
        totalAmount: "677.25",
        currency: "INR",
        paymentMethod: "CASH_AT_COUNTER",
        paymentStatus: "PAID",
        estimatedPrepMinutes: 15,
        confirmedAt: new Date(Date.now() - 60 * 60 * 1000),
        preparingAt: new Date(Date.now() - 55 * 60 * 1000),
        readyAt: new Date(Date.now() - 40 * 60 * 1000),
        servedAt: new Date(Date.now() - 35 * 60 * 1000),
        items: {
          create: [
            {
              menuItemId: dal.id,
              itemNameSnapshot: dal.name,
              basePriceSnapshot: dal.price,
              variantPriceDeltaSnapshot: "0.00",
              unitPriceSnapshot: dal.price,
              quantity: 1,
              lineTotal: dal.price,
            },
            {
              menuItemId: naan.id,
              itemNameSnapshot: naan.name,
              basePriceSnapshot: naan.price,
              variantPriceDeltaSnapshot: "0.00",
              unitPriceSnapshot: naan.price,
              quantity: 1,
              lineTotal: naan.price,
            },
            {
              menuItemId: lassi.id,
              itemNameSnapshot: lassi.name,
              basePriceSnapshot: lassi.price,
              variantPriceDeltaSnapshot: "0.00",
              unitPriceSnapshot: lassi.price,
              quantity: 1,
              lineTotal: lassi.price,
            },
          ],
        },
        statusHistory: {
          create: [
            {
              fromStatus: null,
              toStatus: "PENDING_APPROVAL",
              changedByRole: "CUSTOMER",
              reason: "Seed demo order",
            },
            {
              fromStatus: "PENDING_APPROVAL",
              toStatus: "CONFIRMED",
              changedByUserId: memberUsers.STAFF,
              changedByRole: "STAFF",
            },
            {
              fromStatus: "CONFIRMED",
              toStatus: "PREPARING",
              changedByUserId: memberUsers.KITCHEN,
              changedByRole: "KITCHEN",
            },
            {
              fromStatus: "PREPARING",
              toStatus: "READY",
              changedByUserId: memberUsers.KITCHEN,
              changedByRole: "KITCHEN",
            },
            {
              fromStatus: "READY",
              toStatus: "SERVED",
              changedByUserId: memberUsers.STAFF,
              changedByRole: "STAFF",
            },
          ],
        },
        payment: {
          create: {
            restaurantId: restaurant.id,
            method: "CASH_AT_COUNTER",
            status: "PAID",
            amount: "677.25",
            currency: "INR",
            provider: "cash-counter",
            recordedByUserId: memberUsers.STAFF,
            paidAt: new Date(Date.now() - 30 * 60 * 1000),
          },
        },
      },
    });

    await prisma.review.create({
      data: {
        restaurantId: restaurant.id,
        orderId: servedOrder.id,
        rating: 5,
        comment:
          "Dal Makhani and garlic naan arrived piping hot. Loved tracking every stage from the table!",
        customerName: "Ananya Rao",
      },
    });

    // Active kitchen preparing order
    await prisma.order.create({
      data: {
        restaurantId: restaurant.id,
        tableId: tables["T-02"]!,
        orderNumber: "SS-DEMO-1002",
        idempotencyKey: "seed-demo-order-1002",
        customerName: "Siddharth Mehta",
        customerPhone: "+919876500002",
        status: "PREPARING",
        subtotal: "485.00",
        discountAmount: "0.00",
        taxRatePercent: "5.00",
        taxAmount: "24.25",
        totalAmount: "509.25",
        currency: "INR",
        paymentMethod: "CASH_AT_COUNTER",
        paymentStatus: "PENDING",
        estimatedPrepMinutes: 14,
        confirmedAt: new Date(Date.now() - 10 * 60 * 1000),
        preparingAt: new Date(Date.now() - 6 * 60 * 1000),
        items: {
          create: [
            {
              menuItemId: dal.id,
              itemNameSnapshot: dal.name,
              basePriceSnapshot: dal.price,
              variantPriceDeltaSnapshot: "0.00",
              unitPriceSnapshot: dal.price,
              quantity: 1,
              lineTotal: dal.price,
            },
            {
              menuItemId: naan.id,
              itemNameSnapshot: naan.name,
              basePriceSnapshot: naan.price,
              variantPriceDeltaSnapshot: "0.00",
              unitPriceSnapshot: naan.price,
              quantity: 1,
              lineTotal: naan.price,
            },
          ],
        },
        statusHistory: {
          create: [
            { fromStatus: null, toStatus: "PENDING_APPROVAL", changedByRole: "CUSTOMER" },
            {
              fromStatus: "PENDING_APPROVAL",
              toStatus: "CONFIRMED",
              changedByUserId: memberUsers.STAFF,
              changedByRole: "STAFF",
            },
            {
              fromStatus: "CONFIRMED",
              toStatus: "PREPARING",
              changedByUserId: memberUsers.KITCHEN,
              changedByRole: "KITCHEN",
            },
          ],
        },
        payment: {
          create: {
            restaurantId: restaurant.id,
            method: "CASH_AT_COUNTER",
            status: "PENDING",
            amount: "509.25",
            currency: "INR",
            provider: "cash-counter",
          },
        },
      },
    });
  }

  console.info("Seed completed successfully for The Swaad House.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
