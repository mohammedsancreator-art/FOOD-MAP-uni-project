import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { DEFAULT_SETTINGS } from "./catalog";
import { emitDataChange } from "./events";
import { DataError, type FoodMapRepository } from "./repository";
import { buildSeed } from "./seed";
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
import { parseBackup, settingsSchema } from "./validation";

interface FoodMapDB extends DBSchema {
  restaurants: { key: string; value: Restaurant };
  categories: { key: string; value: MenuCategory; indexes: { byRestaurant: string } };
  dishes: { key: string; value: Dish; indexes: { byRestaurant: string; byCategory: string } };
  orders: { key: string; value: Order; indexes: { byCreated: string } };
  feedback: { key: string; value: Feedback };
  kv: { key: string; value: unknown };
}

export const DB_NAME = "foodmap-local";
/** Bump this and add a `case` in upgrade() for every schema change. */
export const DB_VERSION = 1;

const STORES = ["restaurants", "categories", "dishes", "orders", "feedback", "kv"] as const;

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const bySort = <T extends { sort: number }>(a: T, b: T) => a.sort - b.sort;

function assertPrice(n: number, label: string) {
  if (!Number.isFinite(n) || n < 0) throw new DataError(`${label} must be a number of 0 or more.`, "invalid");
}

export class IndexedDbRepository implements FoodMapRepository {
  private dbPromise: Promise<IDBPDatabase<FoodMapDB>> | null = null;
  private initPromise: Promise<void> | null = null;

  constructor(private dbName = DB_NAME) {}

  private db() {
    if (!this.dbPromise) {
      if (typeof indexedDB === "undefined") {
        return Promise.reject(
          new DataError("This browser does not support local storage (IndexedDB).", "unavailable"),
        );
      }
      this.dbPromise = openDB<FoodMapDB>(this.dbName, DB_VERSION, {
        upgrade(db, oldVersion) {
          // Each case migrates from the previous version. Never edit an old case.
          switch (oldVersion) {
            case 0: {
              db.createObjectStore("restaurants", { keyPath: "id" });
              const c = db.createObjectStore("categories", { keyPath: "id" });
              c.createIndex("byRestaurant", "restaurantId");
              const d = db.createObjectStore("dishes", { keyPath: "id" });
              d.createIndex("byRestaurant", "restaurantId");
              d.createIndex("byCategory", "categoryId");
              const o = db.createObjectStore("orders", { keyPath: "id" });
              o.createIndex("byCreated", "createdAt");
              db.createObjectStore("feedback", { keyPath: "id" });
              db.createObjectStore("kv");
            }
            // case 1: future migrations go here.
          }
        },
        blocked() {
          console.warn("FoodMap: close other FoodMap tabs to finish upgrading local data.");
        },
      }).catch((e) => {
        this.dbPromise = null;
        throw new DataError(
          `Could not open local data: ${e instanceof Error ? e.message : String(e)}`,
          "unavailable",
        );
      });
    }
    return this.dbPromise;
  }

  init() {
    if (!this.initPromise) {
      this.initPromise = (async () => {
        const db = await this.db();
        const seeded = await db.get("kv", "seeded");
        if (seeded) return;
        const count = await db.count("restaurants");
        if (count === 0) {
          await this.writeSeed(db);
        }
        await db.put("kv", new Date().toISOString(), "seeded");
      })().catch((e) => {
        this.initPromise = null;
        throw e;
      });
    }
    return this.initPromise;
  }

  private async writeSeed(db: IDBPDatabase<FoodMapDB>) {
    const seed = buildSeed(uid, new Date().toISOString());
    const tx = db.transaction(["restaurants", "categories", "dishes", "kv"], "readwrite");
    for (const r of seed.restaurants) void tx.objectStore("restaurants").put(r);
    for (const c of seed.categories) void tx.objectStore("categories").put(c);
    for (const d of seed.dishes) void tx.objectStore("dishes").put(d);
    void tx.objectStore("kv").put(seed.settings, "settings");
    await tx.done;
  }

  private async ready() {
    await this.init();
    return this.db();
  }

  // ---------- Restaurants ----------
  async listRestaurants() {
    const db = await this.ready();
    return (await db.getAll("restaurants")).sort(
      (a, b) => a.sort - b.sort || a.name.localeCompare(b.name),
    );
  }

  async getRestaurant(id: string) {
    const db = await this.ready();
    return db.get("restaurants", id);
  }

  async saveRestaurant(input: RestaurantInput) {
    const db = await this.ready();
    const name = input.name?.trim();
    if (!name) throw new DataError("Restaurant name is required.", "invalid");
    assertPrice(input.deliveryFee, "Delivery fee");
    if (input.manualRating != null && (!Number.isFinite(input.manualRating) || input.manualRating < 0 || input.manualRating > 5))
      throw new DataError("Rating must be between 0 and 5.", "invalid");
    const all = await db.getAll("restaurants");
    if (all.some((r) => r.id !== input.id && norm(r.name) === norm(name)))
      throw new DataError(`A restaurant named "${name}" already exists.`, "duplicate");
    const now = new Date().toISOString();
    const existing = input.id ? all.find((r) => r.id === input.id) : undefined;
    if (input.id && !existing) throw new DataError("Restaurant not found.", "not_found");
    const row: Restaurant = {
      ...input,
      name,
      categories: Array.from(new Set(input.categories.map((c) => c.trim()).filter(Boolean))),
      id: existing?.id ?? uid(),
      sort: existing ? input.sort : Math.max(-1, ...all.map((r) => r.sort)) + 1,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.put("restaurants", row);
    emitDataChange();
    return row;
  }

  async deleteRestaurant(id: string) {
    const db = await this.ready();
    const tx = db.transaction(["restaurants", "categories", "dishes"], "readwrite");
    const cats = await tx.objectStore("categories").index("byRestaurant").getAllKeys(id);
    const dishes = await tx.objectStore("dishes").index("byRestaurant").getAllKeys(id);
    await Promise.all([
      tx.objectStore("restaurants").delete(id),
      ...cats.map((k) => tx.objectStore("categories").delete(k)),
      ...dishes.map((k) => tx.objectStore("dishes").delete(k)),
    ]);
    await tx.done;
    emitDataChange();
  }

  async duplicateRestaurant(id: string) {
    const db = await this.ready();
    const src = await db.get("restaurants", id);
    if (!src) throw new DataError("Restaurant not found.", "not_found");
    const all = await db.getAll("restaurants");
    const names = new Set(all.map((r) => norm(r.name)));
    let name = `${src.name} (copy)`;
    for (let i = 2; names.has(norm(name)); i++) name = `${src.name} (copy ${i})`;
    const now = new Date().toISOString();
    const copy: Restaurant = {
      ...src,
      id: uid(),
      name,
      published: false,
      featured: false,
      sort: Math.max(...all.map((r) => r.sort)) + 1,
      createdAt: now,
      updatedAt: now,
    };
    const cats = await db.getAllFromIndex("categories", "byRestaurant", id);
    const dishes = await db.getAllFromIndex("dishes", "byRestaurant", id);
    const catMap = new Map(cats.map((c) => [c.id, uid()]));
    const tx = db.transaction(["restaurants", "categories", "dishes"], "readwrite");
    void tx.objectStore("restaurants").put(copy);
    for (const c of cats) void tx.objectStore("categories").put({ ...c, id: catMap.get(c.id)!, restaurantId: copy.id });
    for (const d of dishes)
      void tx.objectStore("dishes").put({
        ...d,
        id: uid(),
        restaurantId: copy.id,
        categoryId: catMap.get(d.categoryId) ?? d.categoryId,
        variants: d.variants.map((v) => ({ ...v, id: uid() })),
      });
    await tx.done;
    emitDataChange();
    return copy;
  }

  // ---------- Categories ----------
  async listCategories(restaurantId: string) {
    const db = await this.ready();
    return (await db.getAllFromIndex("categories", "byRestaurant", restaurantId)).sort(bySort);
  }

  async saveCategory(input: CategoryInput) {
    const db = await this.ready();
    const name = input.name?.trim();
    if (!name) throw new DataError("Category name is required.", "invalid");
    const siblings = await db.getAllFromIndex("categories", "byRestaurant", input.restaurantId);
    if (siblings.some((c) => c.id !== input.id && norm(c.name) === norm(name)))
      throw new DataError(`This restaurant already has a "${name}" category.`, "duplicate");
    const existing = input.id ? siblings.find((c) => c.id === input.id) : undefined;
    const row: MenuCategory = {
      id: existing?.id ?? uid(),
      restaurantId: input.restaurantId,
      name,
      sort: existing?.sort ?? input.sort ?? Math.max(-1, ...siblings.map((c) => c.sort)) + 1,
    };
    await db.put("categories", row);
    emitDataChange();
    return row;
  }

  async deleteCategory(id: string) {
    const db = await this.ready();
    const tx = db.transaction(["categories", "dishes"], "readwrite");
    const dishKeys = await tx.objectStore("dishes").index("byCategory").getAllKeys(id);
    await Promise.all([
      tx.objectStore("categories").delete(id),
      ...dishKeys.map((k) => tx.objectStore("dishes").delete(k)),
    ]);
    await tx.done;
    emitDataChange();
  }

  async moveCategory(id: string, direction: -1 | 1) {
    const db = await this.ready();
    const cat = await db.get("categories", id);
    if (!cat) return;
    const list = (await db.getAllFromIndex("categories", "byRestaurant", cat.restaurantId)).sort(bySort);
    await this.swap(db, "categories", list, id, direction);
  }

  private async swap<S extends "categories" | "dishes">(
    db: IDBPDatabase<FoodMapDB>,
    store: S,
    list: FoodMapDB[S]["value"][],
    id: string,
    direction: -1 | 1,
  ) {
    const i = list.findIndex((x) => x.id === id);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= list.length) return;
    const a = list[i]!;
    list[i] = list[j]!;
    list[j] = a;
    const tx = db.transaction(store, "readwrite");
    list.forEach((item, idx) => void tx.store.put({ ...item, sort: idx } as never));
    await tx.done;
    emitDataChange();
  }

  // ---------- Dishes ----------
  async listDishes(restaurantId?: string) {
    const db = await this.ready();
    const rows = restaurantId
      ? await db.getAllFromIndex("dishes", "byRestaurant", restaurantId)
      : await db.getAll("dishes");
    return rows.sort(bySort);
  }

  async saveDish(input: DishInput) {
    const db = await this.ready();
    const name = input.name?.trim();
    if (!name) throw new DataError("Dish name is required.", "invalid");
    assertPrice(input.price, "Price");
    input.variants.forEach((v) => {
      if (!v.name.trim()) throw new DataError("Every variant needs a name.", "invalid");
      assertPrice(v.price, `Price of variant "${v.name}"`);
    });
    const cat = await db.get("categories", input.categoryId);
    if (!cat || cat.restaurantId !== input.restaurantId)
      throw new DataError("Choose a menu category for this dish.", "invalid");
    const siblings = await db.getAllFromIndex("dishes", "byRestaurant", input.restaurantId);
    if (siblings.some((d) => d.id !== input.id && norm(d.name) === norm(name)))
      throw new DataError(`This restaurant already has a dish named "${name}".`, "duplicate");
    const existing = input.id ? siblings.find((d) => d.id === input.id) : undefined;
    const inCat = siblings.filter((d) => d.categoryId === input.categoryId);
    const row: Dish = {
      ...input,
      name,
      variants: input.variants.map((v) => ({ ...v, name: v.name.trim(), id: v.id || uid() })),
      id: existing?.id ?? uid(),
      sort:
        existing && existing.categoryId === input.categoryId
          ? existing.sort
          : Math.max(-1, ...inCat.map((d) => d.sort)) + 1,
    };
    await db.put("dishes", row);
    emitDataChange();
    return row;
  }

  async deleteDish(id: string) {
    const db = await this.ready();
    await db.delete("dishes", id);
    emitDataChange();
  }

  async moveDish(id: string, direction: -1 | 1) {
    const db = await this.ready();
    const dish = await db.get("dishes", id);
    if (!dish) return;
    const list = (await db.getAllFromIndex("dishes", "byCategory", dish.categoryId)).sort(bySort);
    await this.swap(db, "dishes", list, id, direction);
  }

  // ---------- Orders ----------
  async listOrders() {
    const db = await this.ready();
    return (await db.getAll("orders")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createOrder(order: NewOrder) {
    const db = await this.ready();
    const row: Order = {
      ...order,
      id: uid(),
      createdAt: new Date().toISOString(),
      status: "awaiting_customer_send",
    };
    await db.put("orders", row);
    emitDataChange();
    return row;
  }

  async setOrderStatus(id: string, status: OrderStatus) {
    const db = await this.ready();
    const o = await db.get("orders", id);
    if (!o) throw new DataError("Order not found.", "not_found");
    await db.put("orders", { ...o, status });
    emitDataChange();
  }

  async deleteOrder(id: string) {
    const db = await this.ready();
    await db.delete("orders", id);
    emitDataChange();
  }

  // ---------- Feedback ----------
  async listFeedback() {
    const db = await this.ready();
    return (await db.getAll("feedback")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getFeedbackSummary() {
    const list = await this.listFeedback();
    return { count: list.length, average: list.length ? list.reduce((s, f) => s + f.rating, 0) / list.length : 0 };
  }

  async addFeedback(rating: number, comment: string) {
    const db = await this.ready();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5)
      throw new DataError("Rating must be 1 to 5 stars.", "invalid");
    const row: Feedback = {
      id: uid(),
      rating,
      comment: comment.trim().slice(0, 500),
      createdAt: new Date().toISOString(),
    };
    await db.put("feedback", row);
    emitDataChange();
    return row;
  }

  async deleteFeedback(id: string) {
    const db = await this.ready();
    await db.delete("feedback", id);
    emitDataChange();
  }

  // ---------- Settings ----------
  async getSettings() {
    const db = await this.ready();
    const raw = await db.get("kv", "settings");
    const parsed = settingsSchema.safeParse(raw ?? DEFAULT_SETTINGS);
    return (parsed.success ? parsed.data : DEFAULT_SETTINGS) as Settings;
  }

  async saveSettings(settings: Settings) {
    const db = await this.ready();
    const parsed = settingsSchema.parse(settings) as Settings;
    await db.put("kv", parsed, "settings");
    emitDataChange();
    return parsed;
  }

  // ---------- Backup ----------
  async exportAll(): Promise<Backup> {
    const db = await this.ready();
    return {
      app: "foodmap",
      version: 1,
      exportedAt: new Date().toISOString(),
      restaurants: await db.getAll("restaurants"),
      categories: await db.getAll("categories"),
      dishes: await db.getAll("dishes"),
      orders: await db.getAll("orders"),
      feedback: await db.getAll("feedback"),
      settings: await this.getSettings(),
    };
  }

  async importAll(raw: Backup) {
    const backup = parseBackup(raw);
    const db = await this.ready();
    const tx = db.transaction([...STORES], "readwrite");
    await Promise.all(STORES.filter((s) => s !== "kv").map((s) => tx.objectStore(s).clear()));
    for (const r of backup.restaurants) void tx.objectStore("restaurants").put(r);
    for (const c of backup.categories) void tx.objectStore("categories").put(c);
    for (const d of backup.dishes) void tx.objectStore("dishes").put(d);
    for (const o of backup.orders) void tx.objectStore("orders").put(o);
    for (const f of backup.feedback) void tx.objectStore("feedback").put(f);
    void tx.objectStore("kv").put(backup.settings, "settings");
    void tx.objectStore("kv").put(new Date().toISOString(), "seeded");
    await tx.done;
    emitDataChange();
  }

  async resetToDemo() {
    const db = await this.ready();
    const tx = db.transaction([...STORES], "readwrite");
    await Promise.all(STORES.map((s) => tx.objectStore(s).clear()));
    await tx.done;
    await this.writeSeed(db);
    await db.put("kv", new Date().toISOString(), "seeded");
    emitDataChange();
  }
}
