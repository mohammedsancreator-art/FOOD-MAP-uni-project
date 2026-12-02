import { emitDataChange } from "./events";
import { IndexedDbRepository } from "./indexeddb-repository";
import { DataError, type FoodMapRepository } from "./repository";
import type { Backup, Dish, Feedback, MenuCategory, Order, Restaurant, Settings } from "./types";

/** Payload of GET /api/catalog. */
export interface CatalogPayload {
  app: "foodmap-catalog";
  restaurants: Restaurant[];
  categories: MenuCategory[];
  dishes: Dish[];
  settings: Settings;
  ratings: { count: number; sum: number };
}

const TOKEN_KEY = "foodmap-admin-token";
const CHANGE_EVENT = "foodmap-admin-change";
const TTL = 15_000;

export const adminToken = {
  get(): string | null {
    try {
      return window.sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(t: string) {
    try {
      window.sessionStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.sessionStorage.removeItem("foodmap-admin-unlocked");
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  },
  EVENT: CHANGE_EVENT,
};

async function api<T>(path: string, init: RequestInit = {}, admin = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("content-type", "application/json");
  if (admin) {
    const t = adminToken.get();
    if (t) headers.set("authorization", `Bearer ${t}`);
  }
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, { ...init, headers });
  } catch {
    throw new DataError("Can't reach the server. Check your connection and try again.", "unavailable");
  }
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) {
    if (res.status === 401 && admin) {
      adminToken.clear();
      throw new DataError("Your admin session expired. Please log in again.", "invalid");
    }
    throw new DataError(body?.error ?? `Server error (${res.status}).`, res.status === 404 ? "not_found" : "invalid");
  }
  return body as T;
}

/** Repository backed by the Netlify Function API (shared by every visitor). */
export class RemoteRepository implements FoodMapRepository {
  private cache: { at: number; admin: boolean; data: CatalogPayload } | null = null;
  private inflight: Promise<CatalogPayload> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private local = new IndexedDbRepository("foodmap-admin-cache");
  private uploaded = new Map<string, string>();

  constructor(prime?: CatalogPayload) {
    if (prime) this.cache = { at: Date.now(), admin: false, data: prime };
  }

  async init() {
    await this.catalog();
  }

  private invalidate() {
    this.cache = null;
    this.inflight = null;
  }

  private catalog(force = false): Promise<CatalogPayload> {
    const admin = !!adminToken.get();
    if (!force && this.cache && this.cache.admin === admin && Date.now() - this.cache.at < TTL) return Promise.resolve(this.cache.data);
    if (!force && this.inflight) return this.inflight;
    const p = api<CatalogPayload>(admin ? "catalog?admin=1" : "catalog", {}, admin)
      .then((data) => {
        this.cache = { at: Date.now(), admin, data };
        return data;
      })
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = p;
    return p;
  }

  // ---------- reads ----------
  async listRestaurants() {
    return [...(await this.catalog()).restaurants]
      .map((r) => ({ ...r, menuImages: r.menuImages ?? [] }))
      .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  }
  async getRestaurant(id: string) {
    return (await this.listRestaurants()).find((r) => r.id === id);
  }
  async listCategories(restaurantId: string) {
    return (await this.catalog()).categories.filter((c) => c.restaurantId === restaurantId).sort((a, b) => a.sort - b.sort);
  }
  async listDishes(restaurantId?: string) {
    return (await this.catalog()).dishes.filter((d) => !restaurantId || d.restaurantId === restaurantId).sort((a, b) => a.sort - b.sort);
  }
  async getSettings() {
    return (await this.catalog()).settings;
  }
  async getFeedbackSummary() {
    const { count, sum } = (await this.catalog()).ratings;
    return { count, average: count ? sum / count : 0 };
  }

  // ---------- catalog writes (validated by the local engine, then pushed) ----------
  private mutate<T>(op: (l: IndexedDbRepository) => Promise<T>): Promise<T> {
    const run = async () => {
      const fresh = await api<CatalogPayload>("catalog?admin=1", {}, true);
      await this.local.importAll({
        app: "foodmap",
        version: 1,
        exportedAt: new Date().toISOString(),
        restaurants: fresh.restaurants,
        categories: fresh.categories,
        dishes: fresh.dishes,
        orders: [],
        feedback: [],
        settings: fresh.settings,
      });
      const result = await op(this.local);
      const snap = await this.local.exportAll();
      const body = {
        restaurants: await Promise.all(snap.restaurants.map(async (r) => ({
          ...r,
          logo: await this.up(r.logo),
          cover: await this.up(r.cover),
          menuImages: (await Promise.all((r.menuImages ?? []).map((m) => this.up(m)))).filter((m): m is string => !!m),
        }))),
        categories: snap.categories,
        dishes: await Promise.all(snap.dishes.map(async (d) => ({ ...d, image: await this.up(d.image) }))),
        settings: snap.settings,
      };
      await api("catalog", { method: "PUT", body: JSON.stringify(body) }, true);
      this.invalidate();
      emitDataChange();
      return result;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  private async up(ref: string | null): Promise<string | null> {
    if (!ref || !ref.startsWith("data:")) return ref;
    const known = this.uploaded.get(ref);
    if (known) return known;
    const { url } = await api<{ url: string }>("images", { method: "POST", body: JSON.stringify({ dataUrl: ref }) }, true);
    this.uploaded.set(ref, url);
    return url;
  }

  saveRestaurant: FoodMapRepository["saveRestaurant"] = (i) => this.mutate((l) => l.saveRestaurant(i));
  deleteRestaurant: FoodMapRepository["deleteRestaurant"] = (id) => this.mutate((l) => l.deleteRestaurant(id));
  duplicateRestaurant: FoodMapRepository["duplicateRestaurant"] = (id) => this.mutate((l) => l.duplicateRestaurant(id));
  saveCategory: FoodMapRepository["saveCategory"] = (i) => this.mutate((l) => l.saveCategory(i));
  deleteCategory: FoodMapRepository["deleteCategory"] = (id) => this.mutate((l) => l.deleteCategory(id));
  moveCategory: FoodMapRepository["moveCategory"] = (id, d) => this.mutate((l) => l.moveCategory(id, d));
  saveDish: FoodMapRepository["saveDish"] = (i) => this.mutate((l) => l.saveDish(i));
  deleteDish: FoodMapRepository["deleteDish"] = (id) => this.mutate((l) => l.deleteDish(id));
  moveDish: FoodMapRepository["moveDish"] = (id, d) => this.mutate((l) => l.moveDish(id, d));
  saveSettings: FoodMapRepository["saveSettings"] = (s) => this.mutate((l) => l.saveSettings(s));
  importAll: FoodMapRepository["importAll"] = (b) => this.mutate((l) => l.importAll({ ...b, orders: [], feedback: [] }));
  resetToDemo: FoodMapRepository["resetToDemo"] = () => this.mutate((l) => l.resetToDemo());

  // ---------- orders & feedback ----------
  async listOrders() {
    return api<Order[]>("orders", {}, true);
  }
  async createOrder(order: Parameters<FoodMapRepository["createOrder"]>[0]) {
    return api<Order>("orders", { method: "POST", body: JSON.stringify(order) });
  }
  async setOrderStatus(id: string, status: Order["status"]) {
    await api(`orders/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }, true);
  }
  async deleteOrder(id: string) {
    await api(`orders/${id}`, { method: "DELETE" }, true);
  }
  async listFeedback() {
    return api<Feedback[]>("feedback", {}, true);
  }
  async addFeedback(rating: number, comment: string) {
    const r = await api<Feedback>("feedback", { method: "POST", body: JSON.stringify({ rating, comment }) });
    this.invalidate();
    return r;
  }
  async deleteFeedback(id: string) {
    await api(`feedback/${id}`, { method: "DELETE" }, true);
    this.invalidate();
  }

  async exportAll(): Promise<Backup> {
    const c = await api<CatalogPayload>("catalog?admin=1", {}, true);
    return {
      app: "foodmap",
      version: 1,
      exportedAt: new Date().toISOString(),
      restaurants: c.restaurants,
      categories: c.categories,
      dishes: c.dishes,
      orders: await this.listOrders(),
      feedback: await this.listFeedback(),
      settings: c.settings,
    };
  }
}

/** Detects whether the Netlify API exists. Returns the public payload when it does. */
export async function probeRemote(): Promise<CatalogPayload | null> {
  let res: Response;
  try {
    res = await fetch("/api/catalog", { headers: { accept: "application/json" } });
  } catch {
    throw new DataError("Can't reach the server. Check your connection and try again.", "unavailable");
  }
  if (res.status >= 500) throw new DataError("The server had a problem. Please try again in a moment.", "unavailable");
  if (!res.ok || !(res.headers.get("content-type") ?? "").includes("application/json")) return null;
  const body = (await res.json().catch(() => null)) as CatalogPayload | null;
  return body?.app === "foodmap-catalog" ? body : null;
}
