import { DEFAULT_CENTER, DEFAULT_DEMO_WHATSAPP, DEFAULT_SETTINGS } from "./catalog";
import type { Dish, MenuCategory, Restaurant, Settings } from "./types";

/**
 * Six clearly-labelled demo restaurants. They are NOT real businesses; their
 * ratings are demo values configured by the admin, not customer reviews.
 */
interface SeedDish {
  name: string;
  description: string;
  price: number;
  image?: string;
  badge?: string;
  variants?: { name: string; price: number }[];
}
interface SeedRestaurant {
  name: string;
  description: string;
  categories: string[];
  address: string;
  openingHours: string;
  deliveryFee: number;
  deliveryTime: string;
  cover: string;
  logo: string;
  manualRating: number;
  featured: boolean;
  studentDeal: boolean;
  offset: [number, number];
  menu: { category: string; dishes: SeedDish[] }[];
}

const SEED: SeedRestaurant[] = [
  {
    name: "Dar Couscous",
    description:
      "Demo listing — slow-cooked Tunisian family recipes: Friday couscous, crispy brik and homemade harissa.",
    categories: ["tunisian"],
    address: "Demo address · Medina, Sousse",
    openingHours: "Every day · 11:30–22:30",
    deliveryFee: 3,
    deliveryTime: "30–45 min",
    cover: "preset:couscous",
    logo: "preset:couscous",
    manualRating: 4.7,
    featured: true,
    studentDeal: false,
    offset: [0.0021, -0.0032],
    menu: [
      {
        category: "Starters",
        dishes: [
          { name: "Brik à l'œuf", description: "Crispy malsouka pastry, egg, tuna, parsley.", price: 4.5, image: "preset:brik", badge: "Classic" },
          { name: "Salade mechouia", description: "Grilled peppers & tomatoes, olive oil, egg.", price: 7 },
        ],
      },
      {
        category: "Couscous",
        dishes: [
          {
            name: "Couscous agneau",
            description: "Hand-rolled semolina, lamb, chickpeas, seasonal vegetables.",
            price: 22,
            image: "preset:couscous",
            badge: "Signature",
            variants: [
              { name: "Regular", price: 22 },
              { name: "Family (3 people)", price: 58 },
            ],
          },
          { name: "Couscous poisson", description: "Sousse-style fish couscous with harissa broth.", price: 26, image: "preset:fish" },
        ],
      },
    ],
  },
  {
    name: "Pizzeria Corniche",
    description: "Demo listing — wood-fired pizzas and fresh pasta a few steps from the sea.",
    categories: ["pizza", "pasta"],
    address: "Demo address · Boulevard de la Corniche, Sousse",
    openingHours: "Every day · 12:00–23:30",
    deliveryFee: 3.5,
    deliveryTime: "25–40 min",
    cover: "preset:pizza",
    logo: "preset:pizza",
    manualRating: 4.5,
    featured: true,
    studentDeal: true,
    offset: [-0.0041, 0.0052],
    menu: [
      {
        category: "Pizzas",
        dishes: [
          {
            name: "Margherita",
            description: "San Marzano tomato, mozzarella, basil.",
            price: 14,
            image: "preset:pizza",
            variants: [
              { name: "Medium", price: 14 },
              { name: "Large", price: 19 },
            ],
          },
          {
            name: "Tunisienne",
            description: "Tuna, olives, egg, harissa, mozzarella.",
            price: 17,
            image: "preset:pizza",
            badge: "Popular",
            variants: [
              { name: "Medium", price: 17 },
              { name: "Large", price: 23 },
            ],
          },
        ],
      },
      {
        category: "Pasta",
        dishes: [{ name: "Pesto genovese", description: "Linguine, basil pesto, pine nuts, parmesan.", price: 16, image: "preset:pesto" }],
      },
    ],
  },
  {
    name: "Burger Lab Sahloul",
    description: "Demo listing — smashed burgers, crispy fries and late-night cravings.",
    categories: ["burgers", "street-food"],
    address: "Demo address · Sahloul, Sousse",
    openingHours: "Every day · 12:00–01:00",
    deliveryFee: 4,
    deliveryTime: "20–35 min",
    cover: "preset:burger",
    logo: "preset:burger",
    manualRating: 4.4,
    featured: true,
    studentDeal: true,
    offset: [0.0068, 0.0021],
    menu: [
      {
        category: "Burgers",
        dishes: [
          {
            name: "Classic smash",
            description: "Double beef patty, cheddar, pickles, house sauce.",
            price: 16,
            image: "preset:burger",
            badge: "Best seller",
            variants: [
              { name: "Single", price: 12 },
              { name: "Double", price: 16 },
            ],
          },
          { name: "Harissa chicken", description: "Crispy chicken, harissa mayo, slaw.", price: 15, image: "preset:burger" },
        ],
      },
      {
        category: "Sides",
        dishes: [{ name: "Fries", description: "Hand-cut, sea salt.", price: 5 }],
      },
    ],
  },
  {
    name: "Green Bowl Khezama",
    description: "Demo listing — colourful bowls, salads and fresh juices.",
    categories: ["healthy"],
    address: "Demo address · Khezama, Sousse",
    openingHours: "Mon–Sat · 10:00–21:00",
    deliveryFee: 3,
    deliveryTime: "25–35 min",
    cover: "preset:bowl",
    logo: "preset:bowl",
    manualRating: 4.6,
    featured: false,
    studentDeal: false,
    offset: [0.0035, 0.0078],
    menu: [
      {
        category: "Bowls",
        dishes: [
          { name: "Mediterranean bowl", description: "Quinoa, grilled chicken, feta, olives, lemon dressing.", price: 18, image: "preset:bowl", badge: "Fresh" },
          { name: "Falafel bowl", description: "Falafel, hummus, tabbouleh, tahini.", price: 16, image: "preset:falafel" },
        ],
      },
      {
        category: "Drinks",
        dishes: [{ name: "Fresh orange juice", description: "Squeezed to order.", price: 5 }],
      },
    ],
  },
  {
    name: "Boulangerie Médina",
    description: "Demo listing — morning croissants, Tunisian pastries and specialty coffee.",
    categories: ["bakery", "coffee"],
    address: "Demo address · Bab Bhar, Sousse",
    openingHours: "Every day · 06:30–20:00",
    deliveryFee: 2.5,
    deliveryTime: "15–25 min",
    cover: "preset:croissants",
    logo: "preset:croissants",
    manualRating: 4.8,
    featured: false,
    studentDeal: true,
    offset: [-0.0019, -0.0061],
    menu: [
      {
        category: "Viennoiseries",
        dishes: [
          { name: "Butter croissant", description: "Laminated with French butter, baked every morning.", price: 2.5, image: "preset:croissants" },
          { name: "Makroud (box of 6)", description: "Semolina, dates, honey syrup.", price: 9, image: "preset:coffee", badge: "Local" },
        ],
      },
      {
        category: "Coffee",
        dishes: [
          {
            name: "Cappuccino",
            description: "Double shot, steamed milk.",
            price: 4.5,
            image: "preset:coffee",
            variants: [
              { name: "Regular", price: 4.5 },
              { name: "Large", price: 6 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Falafel House Boujaafar",
    description: "Demo listing — street-food wraps, falafel and grilled fish by the beach.",
    categories: ["street-food", "seafood"],
    address: "Demo address · Boujaafar, Sousse",
    openingHours: "Every day · 11:00–00:00",
    deliveryFee: 3,
    deliveryTime: "20–30 min",
    cover: "preset:falafel",
    logo: "preset:falafel",
    manualRating: 4.3,
    featured: false,
    studentDeal: true,
    offset: [-0.0058, 0.0012],
    menu: [
      {
        category: "Wraps",
        dishes: [
          { name: "Falafel wrap", description: "Falafel, tahini, pickles, fresh herbs.", price: 7, image: "preset:falafel", badge: "Vegan" },
          { name: "Merguez wrap", description: "Grilled merguez, mechouia, fries inside.", price: 9, image: "preset:brik" },
        ],
      },
      {
        category: "From the grill",
        dishes: [{ name: "Grilled sea bream", description: "Whole dorade, lemon, herbs, salad.", price: 28, image: "preset:fish" }],
      },
    ],
  },
];

export const SEED_RESTAURANT_COUNT = SEED.length;

export function buildSeed(makeId: () => string, nowIso: string) {
  const restaurants: Restaurant[] = [];
  const categories: MenuCategory[] = [];
  const dishes: Dish[] = [];

  SEED.forEach((s, ri) => {
    const restaurantId = makeId();
    restaurants.push({
      id: restaurantId,
      name: s.name,
      description: s.description,
      categories: s.categories,
      address: s.address,
      openingHours: s.openingHours,
      deliveryFee: s.deliveryFee,
      deliveryTime: s.deliveryTime,
      whatsappPhone: DEFAULT_DEMO_WHATSAPP,
      logo: s.logo,
      cover: s.cover,
      menuImages: [],
      manualRating: s.manualRating,
      featured: s.featured,
      published: true,
      acceptingOrders: true,
      studentDeal: s.studentDeal,
      isDemo: true,
      lat: DEFAULT_CENTER[0] + s.offset[0],
      lng: DEFAULT_CENTER[1] + s.offset[1],
      sort: ri,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    s.menu.forEach((m, ci) => {
      const categoryId = makeId();
      categories.push({ id: categoryId, restaurantId, name: m.category, sort: ci });
      m.dishes.forEach((d, di) => {
        dishes.push({
          id: makeId(),
          restaurantId,
          categoryId,
          name: d.name,
          description: d.description,
          image: d.image ?? null,
          price: d.price,
          available: true,
          variants: (d.variants ?? []).map((v) => ({ id: makeId(), name: v.name, price: v.price })),
          badge: d.badge ?? null,
          sort: di,
        });
      });
    });
  });

  const settings: Settings = structuredClone(DEFAULT_SETTINGS);
  return { restaurants, categories, dishes, settings };
}
