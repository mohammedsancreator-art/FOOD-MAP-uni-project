import type { HomepageSections, Settings } from "./types";

/** Default WhatsApp number used for all seeded demo restaurants. */
export const DEFAULT_DEMO_WHATSAPP = "+216 54 328 144";
export const CURRENCY = "TND";
export const DEFAULT_CENTER: [number, number] = [35.8256, 10.63699];

export const CUISINES: { id: string; label: string }[] = [
  { id: "tunisian", label: "Tunisian" },
  { id: "pizza", label: "Pizza" },
  { id: "burgers", label: "Burgers" },
  { id: "healthy", label: "Healthy" },
  { id: "bakery", label: "Bakery" },
  { id: "coffee", label: "Coffee & sweets" },
  { id: "street-food", label: "Street food" },
  { id: "seafood", label: "Seafood" },
  { id: "pasta", label: "Pasta" },
];

export function cuisineLabel(id: string) {
  return CUISINES.find((c) => c.id === id)?.label ?? id.replace(/-/g, " ");
}

export const DEFAULT_SECTIONS: HomepageSections = {
  featured: true,
  map: true,
  allRestaurants: true,
  howItWorks: true,
  siteRating: true,
};

export const DEFAULT_SETTINGS: Settings = {
  siteName: "FoodMap",
  heroTitle: "Good food, right around you.",
  heroSubtitle:
    "Browse local kitchens, build your order, and send it straight to the restaurant on WhatsApp.",
  announcement: "",
  currency: CURRENCY,
  sections: DEFAULT_SECTIONS,
};
