import type {
  Backup,
  CategoryInput,
  Dish,
  DishInput,
  Feedback,
  MenuCategory,
  NewOrder,
  Order,
  OrderStatus,
  Restaurant,
  RestaurantInput,
  Settings,
} from "./types";

/**
 * Storage contract for FoodMap.
 *
 * The app only talks to this interface. Today it is backed by IndexedDB in the
 * browser (see indexeddb-repository.ts). To move online later, implement this
 * interface with Supabase or another database and return it from getRepository().
 */
export interface FoodMapRepository {
  /** Run migrations and seed demo data on first launch. Safe to call many times. */
  init(): Promise<void>;

  listRestaurants(): Promise<Restaurant[]>;
  getRestaurant(id: string): Promise<Restaurant | undefined>;
  saveRestaurant(input: RestaurantInput): Promise<Restaurant>;
  deleteRestaurant(id: string): Promise<void>;
  duplicateRestaurant(id: string): Promise<Restaurant>;

  listCategories(restaurantId: string): Promise<MenuCategory[]>;
  saveCategory(input: CategoryInput): Promise<MenuCategory>;
  deleteCategory(id: string): Promise<void>;
  moveCategory(id: string, direction: -1 | 1): Promise<void>;

  listDishes(restaurantId?: string): Promise<Dish[]>;
  saveDish(input: DishInput): Promise<Dish>;
  deleteDish(id: string): Promise<void>;
  moveDish(id: string, direction: -1 | 1): Promise<void>;

  listOrders(): Promise<Order[]>;
  createOrder(order: NewOrder): Promise<Order>;
  setOrderStatus(id: string, status: OrderStatus): Promise<void>;
  deleteOrder(id: string): Promise<void>;

  listFeedback(): Promise<Feedback[]>;
  /** Public site-rating summary (count + average). */
  getFeedbackSummary(): Promise<{ count: number; average: number }>;
  addFeedback(rating: number, comment: string): Promise<Feedback>;
  deleteFeedback(id: string): Promise<void>;

  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<Settings>;

  exportAll(): Promise<Backup>;
  /** Replaces ALL local data with the backup contents. */
  importAll(backup: Backup): Promise<void>;
  /** Deletes everything and re-creates the six demo restaurants. */
  resetToDemo(): Promise<void>;
}

export class DataError extends Error {
  constructor(
    message: string,
    public code: "duplicate" | "not_found" | "invalid" | "unavailable",
  ) {
    super(message);
    this.name = "DataError";
  }
}
