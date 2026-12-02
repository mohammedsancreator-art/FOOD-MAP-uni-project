/**
 * FoodMap domain types.
 *
 * These types are storage-agnostic: the local IndexedDB repository and any
 * future online repository (Supabase or another database) share them.
 */

/** An image reference: "preset:<key>", a data: URL from an upload, or an https:// link. */
export type ImageRef = string | null;

export interface Restaurant {
  id: string;
  name: string;
  description: string;
  /** Cuisine / category ids, e.g. "tunisian", "pizza". */
  categories: string[];
  address: string;
  openingHours: string;
  /** Delivery fee in TND. */
  deliveryFee: number;
  deliveryTime: string;
  /** Restaurant WhatsApp number as typed by the admin (any format). */
  whatsappPhone: string;
  logo: ImageRef;
  cover: ImageRef;
  /** Photos of the printed menu (shown full-size on the restaurant page). */
  menuImages: string[];
  /**
   * Rating configured manually in the admin dashboard (0–5, or null for none).
   * This is NOT an average of customer reviews.
   */
  manualRating: number | null;
  featured: boolean;
  /** Visible on the local storefront. Unpublished restaurants can be previewed by the admin. */
  published: boolean;
  /** Customers can place orders right now. */
  acceptingOrders: boolean;
  studentDeal: boolean;
  /** Demo content created by the seed — shown with a "Demo listing" label. */
  isDemo: boolean;
  lat: number | null;
  lng: number | null;
  sort: number;
  createdAt: string;
  updatedAt: string;
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  sort: number;
}

export interface DishVariant {
  id: string;
  name: string;
  /** Full price of this variant in TND (replaces the base price). */
  price: number;
}

export interface Dish {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  image: ImageRef;
  /** Base price in TND. */
  price: number;
  available: boolean;
  variants: DishVariant[];
  badge: string | null;
  sort: number;
}

export type OrderStatus =
  | "awaiting_customer_send"
  | "confirmed_by_phone"
  | "completed"
  | "cancelled";

export interface OrderLine {
  dishId: string;
  name: string;
  variantName: string | null;
  unitPrice: number;
  qty: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  reference: string;
  restaurantId: string;
  restaurantName: string;
  whatsappPhone: string;
  customerName: string;
  customerPhone: string;
  address: string;
  locationLink: string | null;
  instructions: string;
  lines: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: string;
  status: OrderStatus;
  message: string;
  createdAt: string;
}

export interface Feedback {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface HomepageSections {
  featured: boolean;
  map: boolean;
  allRestaurants: boolean;
  howItWorks: boolean;
  siteRating: boolean;
}

export interface Settings {
  siteName: string;
  heroTitle: string;
  heroSubtitle: string;
  announcement: string;
  currency: string;
  sections: HomepageSections;
}

export interface Backup {
  app: "foodmap";
  version: 1;
  exportedAt: string;
  restaurants: Restaurant[];
  categories: MenuCategory[];
  dishes: Dish[];
  orders: Order[];
  feedback: Feedback[];
  settings: Settings;
}

export type RestaurantInput = Omit<Restaurant, "id" | "createdAt" | "updatedAt"> & { id?: string };
export type DishInput = Omit<Dish, "id" | "sort"> & { id?: string; sort?: number };
export type CategoryInput = Omit<MenuCategory, "id" | "sort"> & { id?: string; sort?: number };
export type NewOrder = Omit<Order, "id" | "createdAt" | "status">;
