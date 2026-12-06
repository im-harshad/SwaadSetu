import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient, type DietaryTag, type SpiceLevel } from "@prisma/client";

const url = new URL(process.env.DATABASE_URL!);
const prisma = new PrismaClient({
  adapter: new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3307),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    connectionLimit: 5,
  }),
});

interface VariantSpec {
  name: string;
  priceDelta: number;
  isDefault?: boolean;
}

interface ModifierGroupSpec {
  name: string;
  isRequired?: boolean;
  minSelections?: number;
  maxSelections?: number;
  options: Array<{ name: string; priceDelta: number }>;
}

interface DishSpec {
  name: string;
  price: number;
  dietaryTag: DietaryTag;
  isVeg: boolean;
  isPopular?: boolean;
  description?: string;
  prepTimeMinutes?: number;
  spiceLevel?: SpiceLevel;
  variants?: VariantSpec[];
  modifierGroups?: ModifierGroupSpec[];
}

interface CategorySpec {
  name: string;
  description: string;
  items: DishSpec[];
}

const PASTA_ADDONS: ModifierGroupSpec = {
  name: "Pasta Customizations & Add-ons",
  isRequired: false,
  minSelections: 0,
  maxSelections: 3,
  options: [
    { name: "Make it Baked with Cheese", priceDelta: 67 },
    { name: "Add Roasted / Grilled Chicken / Sausages", priceDelta: 53 },
    { name: "Add Seafood", priceDelta: 97 },
  ],
};

const SURYA_CAFE_MENU: CategorySpec[] = [
  {
    name: "Soups",
    description: "Warm, comforting broths and slow-simmered classic soups.",
    items: [
      {
        name: "Cream Of Tomato Soup",
        price: 222,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        description: "All-time favorite creamy tomato soup.",
        prepTimeMinutes: 10,
      },
      {
        name: "Fennel Chicken Soup",
        price: 249,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Thick creamy chicken soup with aromatic fennel paste.",
        prepTimeMinutes: 12,
      },
      {
        name: "Wild Fungi Soup",
        price: 229,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Nutrient-rich wild mushroom soup.",
        prepTimeMinutes: 10,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Non-Veg (Chicken)", priceDelta: 30 },
        ],
      },
      {
        name: "Zuppa Di Verde",
        price: 249,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Italian-style green broccoli soup.",
        prepTimeMinutes: 10,
      },
      {
        name: "Hot & Sour Soup",
        price: 222,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        spiceLevel: "SPICY",
        description: "Classic spicy & tangy Asian soup.",
        prepTimeMinutes: 10,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Non-Veg", priceDelta: 27 },
        ],
      },
      {
        name: "Tom Yum Soup",
        price: 222,
        dietaryTag: "VEG",
        isVeg: true,
        spiceLevel: "SPICY",
        description: "Full-flavored broth infused with lemongrass, ginger, and Thai chilies.",
        prepTimeMinutes: 12,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Non-Veg", priceDelta: 27 },
        ],
      },
      {
        name: "Chef Special Khroda Soup",
        price: 299,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Slow-simmered chef's special bone broth.",
        prepTimeMinutes: 14,
      },
      {
        name: "Manchow Soup",
        price: 222,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        spiceLevel: "MEDIUM",
        description: "Authentic Indo-Chinese Manchow served with crispy noodles.",
        prepTimeMinutes: 10,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Non-Veg", priceDelta: 27 },
        ],
      },
    ],
  },
  {
    name: "Street Vendor",
    description: "Beloved Indian street-style chaats, snacks, and comfort bites.",
    items: [
      {
        name: "House Made Macaroni",
        price: 220,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 12,
      },
      { name: "Ande Ka Funda", price: 237, dietaryTag: "EGG", isVeg: false, prepTimeMinutes: 10 },
      {
        name: "Aloo Tikki Chat",
        price: 265,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 10,
      },
      { name: "Papdi Chaat", price: 275, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 8 },
      {
        name: "Indian Style Maggi",
        price: 277,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 10,
      },
      {
        name: "Gol Gappe",
        price: 285,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 8,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Non-Veg", priceDelta: 10 },
        ],
      },
      { name: "Bhel Puri", price: 292, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 8 },
      { name: "Dhai Bhalla", price: 299, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 8 },
      {
        name: "Indian Style Scrambled Egg",
        price: 345,
        dietaryTag: "EGG",
        isVeg: false,
        prepTimeMinutes: 10,
      },
      {
        name: "Pav Bhaji",
        price: 365,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 14,
      },
      {
        name: "Chicken Tikka Chat",
        price: 385,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 14,
      },
    ],
  },
  {
    name: "Salad",
    description: "Crisp greens, organic bowls, and fresh dressings.",
    items: [
      {
        name: "Caesar Salad",
        price: 267,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        description:
          "Romaine lettuce and croutons dressed with parmesan cheese, olive oil & seasonings.",
        prepTimeMinutes: 10,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Non-Veg (Chicken)", priceDelta: 11 },
        ],
      },
      {
        name: "Veg. Carpaccio Salad",
        price: 267,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Rocket leaves, beetroot, walnut, and homemade dressing.",
        prepTimeMinutes: 10,
      },
      {
        name: "Tropical Chicken Salad",
        price: 277,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Served with fresh fruits, grilled chicken & pomegranate dressing.",
        prepTimeMinutes: 12,
      },
      {
        name: "Quinoa & Sprout Salad",
        price: 287,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Organic quinoa & sprouts salad.",
        prepTimeMinutes: 10,
      },
      {
        name: "Chef Deal Salad",
        price: 287,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Chef's special cold & hot meat salad.",
        prepTimeMinutes: 12,
      },
    ],
  },
  {
    name: "Wraps",
    description: "Hand-rolled Lebanese, peri-peri, and regional wraps.",
    items: [
      {
        name: "Mediterranean Traditional Chicken Shawarma",
        price: 269,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        description: "Lebanese style chicken shawarma wrap.",
        prepTimeMinutes: 12,
      },
      {
        name: "Chicken Peri-Peri Wraps",
        price: 267,
        dietaryTag: "NON_VEG",
        isVeg: false,
        spiceLevel: "SPICY",
        description: "Veggies, cheddar & peri-peri chicken wrapped with house-made dip.",
        prepTimeMinutes: 12,
      },
      {
        name: "Veg. Peri-Peri Wraps",
        price: 245,
        dietaryTag: "VEG",
        isVeg: true,
        spiceLevel: "SPICY",
        description: "Vegetables & peri-peri cottage cheese wrapped with house-made dip.",
        prepTimeMinutes: 12,
      },
      {
        name: "Crispy Fried Wrap",
        price: 245,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Crumb-fried polenta & lettuce with chipotle sauce.",
        prepTimeMinutes: 12,
      },
      {
        name: "Palingo Cottage Cheese Wrap",
        price: 247,
        dietaryTag: "VEG",
        isVeg: true,
        description:
          "Indian regional flavor marinated cottage cheese wrapped in continental style.",
        prepTimeMinutes: 12,
      },
      {
        name: "Palingo Chicken Wrap",
        price: 268,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Indian regional flavor marinated chicken wrapped in continental style.",
        prepTimeMinutes: 12,
      },
    ],
  },
  {
    name: "Sandwich",
    description: "Toasted gourmet sandwiches and grilled classics.",
    items: [
      {
        name: "Chicken Tikka Sandwich",
        price: 317,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        prepTimeMinutes: 12,
      },
      {
        name: "Paneer Tikka Sandwich",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 12,
      },
      {
        name: "Achari Paneer Tikka Sandwich",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 12,
      },
      {
        name: "Special Grilled Sandwich",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Chef's special grilled club sandwich.",
        prepTimeMinutes: 12,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Non-Veg", priceDelta: 20 },
        ],
      },
      {
        name: "Fungi Cheese Tomato Sandwich",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Tomato, cheese, onion & spiced cauliflower between toasted slices.",
        prepTimeMinutes: 12,
      },
      {
        name: "Roasted Chicken Cheese Sandwich",
        price: 317,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 12,
      },
      {
        name: "Poulet Vert Chicken Sandwich",
        price: 317,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Spinach and herb chicken sandwich.",
        prepTimeMinutes: 12,
      },
    ],
  },
  {
    name: "Burger",
    description: "Artisanal stacked burgers served fresh off the grill.",
    items: [
      {
        name: "Black Mamba Burger",
        price: 534,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        description: "Activated charcoal bun burger.",
        prepTimeMinutes: 15,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Chicken", priceDelta: 0 },
        ],
      },
      {
        name: "Jucy-Lucy Burger",
        price: 296,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        description: "Secret house special cheese-stuffed burger.",
        prepTimeMinutes: 14,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Chicken", priceDelta: 51 },
        ],
      },
      {
        name: "Overloaded Chicken Burger",
        price: 357,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Two styles of chicken layered in one burger.",
        prepTimeMinutes: 15,
      },
      {
        name: "Mutton Seekh Burger",
        price: 392,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 15,
      },
      {
        name: "Veg Classic Burger",
        price: 317,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Assorted vegetables, soya, and potato patty.",
        prepTimeMinutes: 12,
      },
      {
        name: "The Royal Burger",
        price: 347,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Signature royal double-layered burger.",
        prepTimeMinutes: 15,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Chicken", priceDelta: 50 },
        ],
      },
    ],
  },
  {
    name: "Sizzler",
    description:
      "Served on a hot iron sizzler plate with sautéed vegetables, herbed rice, fries & caramelized apple.",
    items: [
      {
        name: "Veg. Sizzler",
        price: 441,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Topped with assorted veg patty.",
        prepTimeMinutes: 18,
      },
      {
        name: "Cottage Cheese Sizzler",
        price: 441,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        description: "Topped with cottage cheese shashlik.",
        prepTimeMinutes: 18,
      },
      {
        name: "Stuffed Chicken Sizzler",
        price: 469,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        description: "Chicken stuffed with spinach and cheese.",
        prepTimeMinutes: 20,
      },
      {
        name: "Five Spices Chicken Sizzler",
        price: 469,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Chicken grilled with chef's secret five spices.",
        prepTimeMinutes: 20,
      },
      {
        name: "Special Indian Sizzler",
        price: 441,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Indian meal served on a sizzling iron platter.",
        prepTimeMinutes: 18,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Chicken", priceDelta: 28 },
        ],
      },
    ],
  },
  {
    name: "Let's Share",
    description: "Grand platters built for sharing at the table.",
    items: [
      {
        name: "Tandoori Platter (Veg.)",
        price: 637,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        description:
          "Achari Paneer Tikka, Corn Palak Tikki, Tandoori Aloo, Dahi ke Kebab & Banarasi Seekh Kebab.",
        prepTimeMinutes: 22,
      },
      {
        name: "Tandoori Platter (Non-Veg.)",
        price: 723,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        description:
          "Chicken Malai Tikka, Murg Anari Seekh, Mutton Seekh, Fish Tikka & Chicken Tikka.",
        prepTimeMinutes: 24,
      },
      {
        name: "Mediterranean Mezze (Veg.)",
        price: 637,
        dietaryTag: "VEG",
        isVeg: true,
        description:
          "Hummus, Baba Ganoush, Tahini, Tabbouleh, Quinoa Kibbeh, Falafel, Cheese Cigar Roll & Pita Bread.",
        prepTimeMinutes: 18,
      },
      {
        name: "Mediterranean Mezze (Non-Veg.)",
        price: 723,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description:
          "Hummus, Baba Ganoush, Tahini, Tabbouleh, Chicken Kibbeh, Shawarma, Chicken Cigar Roll, Fish Fatayer & Pita.",
        prepTimeMinutes: 20,
      },
    ],
  },
  {
    name: "Veg. Starter",
    description: "Smoky tandoor starters and crisp vegetarian appetizers.",
    items: [
      {
        name: "Tandoori Momos",
        price: 374,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 14,
      },
      {
        name: "Punjabi Paneer Tikka",
        price: 337,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 15,
      },
      {
        name: "Achari Paneer Tikka",
        price: 337,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 15,
      },
      {
        name: "Palingo Paneer Tikka",
        price: 337,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 15,
      },
      {
        name: "Tandoori Soya Chap",
        price: 333,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
      },
      { name: "Dhai Ke Kebab", price: 314, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      { name: "Corn Palak Tikki", price: 314, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      { name: "Tandoori Aloo", price: 328, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 14 },
      { name: "Vanarise Seekh", price: 312, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 14 },
      {
        name: "Tandoori Broccoli",
        price: 314,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
      },
      {
        name: "Crispy Cone Trey (Masaledar Jhatpat Chakhna)",
        price: 244,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 10,
      },
    ],
  },
  {
    name: "Non-Veg. Starter",
    description: "Char-grilled kebabs, tikkas, and coastal tandoori bites.",
    items: [
      {
        name: "Chicken Tandoori Momos",
        price: 404,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 15,
      },
      {
        name: "Chicken Tikka",
        price: 397,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        prepTimeMinutes: 16,
      },
      {
        name: "Chicken Malai Tikka",
        price: 404,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        prepTimeMinutes: 16,
      },
      {
        name: "Palingo Chicken",
        price: 404,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Achari Tangri",
        price: 404,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Tandoori Chicken Wings",
        price: 404,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 15,
      },
      {
        name: "Tandoori Chicken",
        price: 404,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        prepTimeMinutes: 20,
        variants: [
          { name: "Half", priceDelta: 0, isDefault: true },
          { name: "Full", priceDelta: 321 },
        ],
      },
      {
        name: "Afgani Chicken",
        price: 425,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Murg Anari Seekh",
        price: 404,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Murg Seekh Glafi",
        price: 404,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Mutton Seekh",
        price: 455,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Tandoori Prawns",
        price: 501,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Ajawani Fish Tikka",
        price: 491,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
    ],
  },
  {
    name: "Chinese",
    description: "Wok-tossed Indo-Chinese favorites, rolls, and momos.",
    items: [
      {
        name: "Chilly Chicken",
        price: 329,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        spiceLevel: "SPICY",
        prepTimeMinutes: 14,
      },
      {
        name: "Cheese Chilly",
        price: 329,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        spiceLevel: "MEDIUM",
        prepTimeMinutes: 14,
      },
      {
        name: "Soya Champ Chilly",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
      },
      { name: "Chilly Khumb", price: 309, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      { name: "Chilly Potato", price: 297, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      {
        name: "Honey Chilly Cauliflower",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 12,
      },
      {
        name: "Crispy Corn Salt & Pepper",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 12,
      },
      { name: "Thai Spring Roll", price: 301, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      {
        name: "Thai Spring Roll Chicken",
        price: 339,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 14,
      },
      { name: "Crispy Lamb", price: 401, dietaryTag: "NON_VEG", isVeg: false, prepTimeMinutes: 16 },
      {
        name: "Crispy Honey Chilly Chicken",
        price: 333,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 14,
      },
      {
        name: "Lemon Chicken (Starter)",
        price: 325,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 14,
      },
      {
        name: "Drums Of Heaven (Saucy)",
        price: 337,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 15,
      },
      {
        name: "Steamed / Classic Momos (Veg)",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 12,
        variants: [
          { name: "Veggie", priceDelta: 0, isDefault: true },
          { name: "Cheesy", priceDelta: 0 },
          { name: "Soya", priceDelta: 0 },
        ],
      },
      {
        name: "Momos Chicken",
        price: 374,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 14,
      },
    ],
  },
  {
    name: "Continentals",
    description: "Crispy small plates, Mediterranean bites, tacos & nachos.",
    items: [
      { name: "Cigar Roll Veg.", price: 301, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      { name: "Veg. Brochette", price: 297, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      {
        name: "Jalapeno Cheese Croquettes",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 12,
      },
      { name: "Falafel", price: 394, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      { name: "Shish Touk", price: 327, dietaryTag: "NON_VEG", isVeg: false, prepTimeMinutes: 15 },
      {
        name: "Brandy Chicken Wings",
        price: 454,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 15,
      },
      { name: "Tacos", price: 429, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      {
        name: "Charcoal Fried Chicken",
        price: 453,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      { name: "Jal Peri", price: 492, dietaryTag: "NON_VEG", isVeg: false, prepTimeMinutes: 15 },
      {
        name: "Crispy Calamari Rings (Fried)",
        price: 597,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 15,
      },
      {
        name: "Drunken Prawns",
        price: 501,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Loaded Nachos",
        price: 417,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 10,
      },
      {
        name: "Chicken Cigar Roll",
        price: 339,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 12,
      },
    ],
  },
  {
    name: "Pizza",
    description: "Probiotic-based sourdough artisanal whole-wheat crust pizzas.",
    items: [
      {
        name: "Loaded Chicken Pizza",
        price: 493,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        description:
          "4 chicken tastes fused: Grilled Chicken, Gilafi Chicken Seekh, Punjabi Chicken Tikka & Chicken Sausage.",
        prepTimeMinutes: 18,
      },
      {
        name: "Achari Mutton Seekh Pizza",
        price: 437,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Fantasy Pizza",
        price: 417,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Pepperoni, Chicken Salami and Chicken Sausage.",
        prepTimeMinutes: 16,
      },
      {
        name: "Chicken Tikka Pizza",
        price: 411,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Chicken Peri Peri Pizza",
        price: 411,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Grilled chicken, bell pepper and red paprika.",
        prepTimeMinutes: 16,
      },
      {
        name: "Mexican Pizza",
        price: 375,
        dietaryTag: "VEG",
        isVeg: true,
        description:
          "Bell pepper, American corn, jalapeno, paprika, cocktail onion, olives, salsa & sour cream.",
        prepTimeMinutes: 16,
        modifierGroups: [
          {
            name: "Protein Add-on",
            isRequired: false,
            minSelections: 0,
            maxSelections: 1,
            options: [{ name: "Add Chicken", priceDelta: 47 }],
          },
        ],
      },
      {
        name: "Assorted Vegetables Pizza",
        price: 357,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Artichoke, sundried tomato, olives and shiitake mushroom.",
        prepTimeMinutes: 15,
      },
      {
        name: "Punjabi Paneer Tikka Pizza",
        price: 353,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 16,
      },
      {
        name: "Pizza Al Verdure",
        price: 329,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Indian garden greens.",
        prepTimeMinutes: 15,
      },
      {
        name: "Margherita Pizza",
        price: 317,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 14,
      },
    ],
  },
  {
    name: "Main Course (Veg.)",
    description: "Rich vegetarian curries, dals, and wok gravies.",
    items: [
      {
        name: "Kadhai Paneer",
        price: 497,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 16,
      },
      { name: "Paneer Lababdar", price: 493, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 16 },
      {
        name: "Paneer Tikka Masala",
        price: 489,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 16,
      },
      { name: "Paneer Makhni", price: 487, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 16 },
      {
        name: "Corn Mutter Mushroom",
        price: 389,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 15,
      },
      {
        name: "Mirch Baingan Masala",
        price: 387,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 15,
      },
      {
        name: "Veg. Kolhapuri",
        price: 384,
        dietaryTag: "VEG",
        isVeg: true,
        spiceLevel: "SPICY",
        prepTimeMinutes: 15,
      },
      { name: "Soya Chap Masala", price: 381, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 15 },
      {
        name: "Dal Makhani",
        price: 417,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 14,
      },
      { name: "Dal Sultani", price: 397, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 14 },
      { name: "Dal Tadka", price: 397, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 12 },
      {
        name: "Thai Curry (Veg)",
        price: 397,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 15,
        variants: [
          { name: "Red Curry", priceDelta: 0, isDefault: true },
          { name: "Green Curry", priceDelta: 0 },
        ],
      },
      {
        name: "Mushroom Chilly With Gravy",
        price: 389,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
      },
      {
        name: "Falafal Manchurian",
        price: 384,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
      },
      {
        name: "Cheese Pepper Schezwan",
        price: 383,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
      },
      {
        name: "Sauté Vegetables With Black Beans Sauce",
        price: 383,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
        modifierGroups: [
          {
            name: "Add-on",
            isRequired: false,
            minSelections: 0,
            maxSelections: 1,
            options: [{ name: "Add Paneer", priceDelta: 65 }],
          },
        ],
      },
    ],
  },
  {
    name: "Main Course (Non-Veg.)",
    description: "Classic Indian and Asian non-vegetarian main dishes.",
    items: [
      {
        name: "Kadhai Prawn",
        price: 627,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Prawn Masala",
        price: 627,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Prawn Coconut Curry",
        price: 627,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      { name: "Fish Curry", price: 627, dietaryTag: "NON_VEG", isVeg: false, prepTimeMinutes: 18 },
      {
        name: "Lemon Coriander Fish",
        price: 627,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Mutton Rahra",
        price: 597,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        prepTimeMinutes: 22,
      },
      {
        name: "Mutton Rogan Josh",
        price: 567,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 22,
      },
      {
        name: "Kadhai Chicken",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Classic Butter Chicken",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        prepTimeMinutes: 18,
      },
      {
        name: "Chicken Makkhanwala (With Bone)",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Chicken Tikka Masala",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Dhabe Ka Murg",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Chicken Lababdar",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Pepper Chicken",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Saffron Chicken Curry",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
      },
      {
        name: "Diced Chicken Black Beans Sauce",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Lemon Chicken (Main)",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Hong Kong Chicken",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 16,
      },
      {
        name: "Thai Curry (Non-Veg)",
        price: 537,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 18,
        variants: [
          { name: "Red Curry", priceDelta: 0, isDefault: true },
          { name: "Green Curry", priceDelta: 0 },
        ],
      },
    ],
  },
  {
    name: "Pasta",
    description: "Italian pasta classics with optional baked cheese or protein add-ons.",
    items: [
      {
        name: "Penne Arrabiata",
        price: 345,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        spiceLevel: "MEDIUM",
        prepTimeMinutes: 14,
        modifierGroups: [PASTA_ADDONS],
      },
      {
        name: "Penne Alfredo",
        price: 345,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 14,
        modifierGroups: [PASTA_ADDONS],
      },
      {
        name: "Fusilli Pesto Alfredo",
        price: 345,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
        modifierGroups: [PASTA_ADDONS],
      },
      {
        name: "Spaghetti Primavera",
        price: 345,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
        modifierGroups: [PASTA_ADDONS],
      },
      {
        name: "Lasagne Ratatouille",
        price: 379,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 18,
        variants: [
          { name: "Veg", priceDelta: 0, isDefault: true },
          { name: "Chicken", priceDelta: 78 },
        ],
      },
    ],
  },
  {
    name: "Main Course (Continental)",
    description: "European grills, Moroccan tagine, and plated continental entrées.",
    items: [
      {
        name: "Stuffed Chicken With Red Wine Sauce",
        price: 447,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Chicken breast stuffed with spinach & mozzarella cheese.",
        prepTimeMinutes: 20,
      },
      {
        name: "Chicken Roulade",
        price: 447,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description:
          "Chicken breast, bell peppers, spinach, jalapeño, red paprika, cheese & shiitake mushroom jus.",
        prepTimeMinutes: 20,
      },
      {
        name: "Moroccan Tagine",
        price: 574,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Traditionally spiced slow-cooked Moroccan tagine.",
        prepTimeMinutes: 22,
      },
      {
        name: "Grilled Fish",
        price: 596,
        dietaryTag: "NON_VEG",
        isVeg: false,
        description: "Grilled fish with mashed potato & lemon butter sauce.",
        prepTimeMinutes: 18,
      },
      {
        name: "Lamb Chop",
        price: 596,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        description: "Lamb cooked with wine, mashed potato & broccoli.",
        prepTimeMinutes: 22,
      },
      {
        name: "Grilled Cottage Cheese",
        price: 457,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Paneer shashlik with bell pepper and herbed rice in pepper sauce.",
        prepTimeMinutes: 16,
      },
      {
        name: "Garden Fresh Vegetable",
        price: 396,
        dietaryTag: "VEG",
        isVeg: true,
        description:
          "Grilled bell pepper, broccoli, zucchini, carrot & mushroom with tomato basil sauce.",
        prepTimeMinutes: 15,
      },
      {
        name: "Polenta Steak",
        price: 450,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Grilled polenta and vegetables with pink pepper sauce.",
        prepTimeMinutes: 16,
      },
    ],
  },
  {
    name: "Rice & Noodles",
    description: "Wok-tossed noodles, fried rice, and fragrant basmati bowls.",
    items: [
      {
        name: "Chilly Chicken (Sauce) Combo",
        price: 377,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 15,
        variants: [
          { name: "With Hakka Noodle", priceDelta: 0, isDefault: true },
          { name: "With Fried Rice", priceDelta: 0 },
        ],
      },
      {
        name: "Chilly Paneer (Sauce) Combo",
        price: 327,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 15,
        variants: [
          { name: "With Hakka Noodle", priceDelta: 0, isDefault: true },
          { name: "With Fried Rice", priceDelta: 0 },
        ],
      },
      {
        name: "Hot Garlic (Sauce) With Pan Fried Noodle",
        price: 307,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 14,
      },
      {
        name: "Nasi Goreng Rice",
        price: 251,
        dietaryTag: "NON_VEG",
        isVeg: false,
        prepTimeMinutes: 14,
      },
      { name: "Jeera Rice", price: 227, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 10 },
      { name: "Steamed Rice", price: 200, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 10 },
    ],
  },
  {
    name: "Biryani & Raita",
    description: "Slow-sealed dum biryanis and chilled accompaniments.",
    items: [
      {
        name: "Gosht Biryani",
        price: 557,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        prepTimeMinutes: 22,
      },
      {
        name: "Chicken Biryani",
        price: 457,
        dietaryTag: "NON_VEG",
        isVeg: false,
        isPopular: true,
        prepTimeMinutes: 20,
      },
      { name: "Soya Biryani", price: 397, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 18 },
      {
        name: "Fresh Curd Raita",
        price: 187,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 6,
        variants: [
          { name: "Mix Veg", priceDelta: 0, isDefault: true },
          { name: "Tomato", priceDelta: 0 },
          { name: "Onion", priceDelta: 0 },
          { name: "Cucumber", priceDelta: 0 },
          { name: "Boondi", priceDelta: 0 },
          { name: "Pineapple", priceDelta: 0 },
          { name: "Beetroot", priceDelta: 0 },
        ],
      },
    ],
  },
  {
    name: "Breads",
    description: "Tandoor-baked rotis, parathas, naans, and stuffed kulchas.",
    items: [
      {
        name: "Roti / Butter Roti",
        price: 47,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 6,
        variants: [
          { name: "Tandoori Roti", priceDelta: 0, isDefault: true },
          { name: "Butter Roti", priceDelta: 0 },
        ],
      },
      {
        name: "Paratha",
        price: 67,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 8,
        variants: [
          { name: "Laccha", priceDelta: 0, isDefault: true },
          { name: "Pudina", priceDelta: 0 },
          { name: "Mirchi", priceDelta: 0 },
        ],
      },
      { name: "Missi Roti", price: 70, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 8 },
      { name: "Kuboos Naan", price: 77, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 8 },
      {
        name: "Stuffed Kulcha",
        price: 99,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 10,
      },
    ],
  },
  {
    name: "Desserts & Ice Creams",
    description: "Warm brownies, cheesecakes, baklava, and Baskin Robbins scoops.",
    items: [
      {
        name: "Sizzling Brownie Sundae",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 10,
      },
      { name: "Baklava Rolls", price: 297, dietaryTag: "VEG", isVeg: true, prepTimeMinutes: 8 },
      {
        name: "Volkeno Bomb (Lava Cake)",
        price: 297,
        dietaryTag: "VEG",
        isVeg: true,
        isPopular: true,
        prepTimeMinutes: 12,
      },
      {
        name: "Pimento Cheese Cake",
        price: 177,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 6,
      },
      {
        name: "Blueberry Cheese Cake",
        price: 177,
        dietaryTag: "VEG",
        isVeg: true,
        prepTimeMinutes: 6,
      },
      {
        name: "Baskin Robbins Single Scoop",
        price: 137,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Baskin Robbins authentic ice cream scoop.",
        prepTimeMinutes: 4,
        variants: [
          { name: "Delight", priceDelta: 0, isDefault: true },
          { name: "Timeless", priceDelta: 10 },
          { name: "Favorite", priceDelta: 20 },
          { name: "Divine", priceDelta: 40 },
        ],
      },
      {
        name: "Baskin Robbins Double Scoop",
        price: 203,
        dietaryTag: "VEG",
        isVeg: true,
        description: "Baskin Robbins double scoop selection.",
        prepTimeMinutes: 4,
        variants: [
          { name: "Delight", priceDelta: 0, isDefault: true },
          { name: "Timeless", priceDelta: 14 },
          { name: "Favorite", priceDelta: 26 },
          { name: "Divine", priceDelta: 56 },
        ],
      },
    ],
  },
];

async function main() {
  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: "surya-cafe" },
  });

  if (!restaurant) {
    throw new Error("Restaurant with slug 'surya-cafe' not found in database.");
  }

  await prisma.restaurant.update({
    where: { id: restaurant.id },
    data: {
      cuisineType:
        restaurant.cuisineType ?? "Multi-Cuisine Café · Indian, Sizzlers, Pizza, Pasta & Asian",
      welcomeMessage:
        "Welcome to Surya Cafe! Roam our interactive 3D culinary room, explore freshly crafted dishes, and order directly from your table.",
      logoUrl: restaurant.logoUrl ?? "/images/brand/swaad-house-logo.svg",
      coverImageUrl: restaurant.coverImageUrl ?? "/images/brand/swaad-house-cover.svg",
    },
  });

  let addedCategories = 0;
  let addedItems = 0;

  for (let catIdx = 0; catIdx < SURYA_CAFE_MENU.length; catIdx++) {
    const catSpec = SURYA_CAFE_MENU[catIdx]!;
    let category = await prisma.menuCategory.findFirst({
      where: { restaurantId: restaurant.id, name: catSpec.name, isArchived: false },
    });

    if (!category) {
      category = await prisma.menuCategory.create({
        data: {
          restaurantId: restaurant.id,
          name: catSpec.name,
          description: catSpec.description,
          sortOrder: catIdx + 10,
          isActive: true,
        },
      });
      addedCategories++;
    }

    for (let itemIdx = 0; itemIdx < catSpec.items.length; itemIdx++) {
      const dish = catSpec.items[itemIdx]!;
      const existingDish = await prisma.menuItem.findFirst({
        where: {
          restaurantId: restaurant.id,
          categoryId: category.id,
          name: dish.name,
          isArchived: false,
        },
      });
      if (existingDish) continue;

      await prisma.menuItem.create({
        data: {
          restaurantId: restaurant.id,
          categoryId: category.id,
          name: dish.name,
          description: dish.description ?? null,
          price: dish.price.toFixed(2),
          dietaryTag: dish.dietaryTag,
          isVeg: dish.isVeg,
          isAvailable: true,
          isSoldOut: false,
          isPopular: dish.isPopular ?? false,
          prepTimeMinutes: dish.prepTimeMinutes ?? 14,
          spiceLevel: dish.spiceLevel ?? null,
          sortOrder: itemIdx + 1,
          variants: dish.variants
            ? {
                create: dish.variants.map((v, vIdx) => ({
                  restaurantId: restaurant.id,
                  name: v.name,
                  priceDelta: v.priceDelta.toFixed(2),
                  isDefault: v.isDefault ?? vIdx === 0,
                  isAvailable: true,
                  sortOrder: vIdx + 1,
                })),
              }
            : undefined,
          modifierGroups: dish.modifierGroups
            ? {
                create: dish.modifierGroups.map((g, gIdx) => ({
                  restaurantId: restaurant.id,
                  name: g.name,
                  isRequired: g.isRequired ?? false,
                  minSelections: g.minSelections ?? 0,
                  maxSelections: g.maxSelections ?? 1,
                  sortOrder: gIdx + 1,
                  options: {
                    create: g.options.map((o, oIdx) => ({
                      restaurantId: restaurant.id,
                      name: o.name,
                      priceDelta: o.priceDelta.toFixed(2),
                      isAvailable: true,
                      sortOrder: oIdx + 1,
                    })),
                  },
                })),
              }
            : undefined,
        },
      });
      addedItems++;
    }
  }

  console.info(
    `Surya Cafe menu import complete: added ${addedCategories} categories and ${addedItems} dishes.`,
  );
}

main()
  .catch((err) => {
    console.error("Failed to import Surya Cafe menu:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
