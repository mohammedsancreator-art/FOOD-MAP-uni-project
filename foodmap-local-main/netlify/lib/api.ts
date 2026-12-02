/**
 * FoodMap API (runs as a Netlify Function, storage = Netlify Blobs).
 * Written against a tiny `Store` interface so it can be unit-tested in memory.
 */
import {
  categorySchema,
  dishSchema,
  feedbackSchema,
  orderSchema,
  restaurantSchema,
  settingsSchema,
} from "../../src/lib/data/validation";
import { buildSeed } from "../../src/lib/data/seed";
import { z } from "zod";

export interface Store {
  getJSON(key: string): Promise<any | null>;
  setJSON(key: string, value: unknown): Promise<void>;
  getBin(key: string): Promise<{ data: ArrayBuffer; type: string } | null>;
  setBin(key: string, data: ArrayBuffer, type: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

export interface ApiEnv {
  ADMIN_PASSWORD?: string | undefined;
  AUTH_SECRET?: string | undefined;
}

const enc = new TextEncoder();
const TOKEN_TTL_MS = 12 * 3600_000;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
const err = (status: number, message: string) => json({ error: message }, status, { "cache-control": "no-store" });

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha(s: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}
async function safeEqual(a: string, b: string) {
  const [x, y] = await Promise.all([sha(a), sha(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i]! ^ y[i]!;
  return d === 0;
}

const failures = new Map<string, { n: number; until: number }>();

export function createHandler(store: Store, env: ApiEnv) {
  const secret = () => env.AUTH_SECRET || env.ADMIN_PASSWORD || "";

  async function isAdmin(req: Request) {
    const m = /^Bearer (\d+)\.([0-9a-f]{64})$/.exec(req.headers.get("authorization") ?? "");
    if (!m || !secret()) return false;
    if (Number(m[1]) < Date.now()) return false;
    return safeEqual(await hmac(secret(), `admin.${m[1]}`), m[2]!);
  }

  async function loadCatalog() {
    const stored = await store.getJSON("catalog");
    if (stored) return stored as { restaurants: any[]; categories: any[]; dishes: any[]; settings: any };
    // Nothing saved yet: show the demo restaurants (stable ids) until the admin saves for the first time.
    let n = 0;
    return buildSeed(() => `demo-${++n}`, "2026-01-01T00:00:00.000Z");
  }

  async function ratings() {
    const keys = await store.list("feedback/");
    let sum = 0;
    for (const k of keys) sum += Number(k.split("_").pop()) || 0;
    return { count: keys.length, sum };
  }

  async function readBody(req: Request, max = 1_500_000) {
    const text = await req.text();
    if (text.length > max) throw new HttpError(413, "Request too large.");
    try {
      return JSON.parse(text);
    } catch {
      throw new HttpError(400, "Invalid JSON.");
    }
  }

  // هوني تتفرّع طلبات الـ API حسب الرابط والـ HTTP method.
  async function handle(req: Request, ip = "unknown"): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/(?:\.netlify\/functions\/api|api)\/?/, "").replace(/\/$/, "");
    const parts = path.split("/");
    const method = req.method;

    // ---- admin login ----
    if (path === "admin/login" && method === "POST") {
      if (!env.ADMIN_PASSWORD) return err(503, "ADMIN_PASSWORD is not set in the Netlify environment variables yet.");
      const f = failures.get(ip);
      if (f && f.until > Date.now() && f.n >= 8) return err(429, "Too many attempts. Try again in a few minutes.");
      const body = await readBody(req, 2000);
      const ok = typeof body?.password === "string" && (await safeEqual(body.password, env.ADMIN_PASSWORD));
      if (!ok) {
        failures.set(ip, { n: (f && f.until > Date.now() ? f.n : 0) + 1, until: Date.now() + 10 * 60_000 });
        return err(401, "Wrong password.");
      }
      failures.delete(ip);
      const exp = Date.now() + TOKEN_TTL_MS;
      return json({ token: `${exp}.${await hmac(secret(), `admin.${exp}`)}`, expiresAt: exp }, 200, { "cache-control": "no-store" });
    }

    // الكاتالوغ متاح للزوار، أما بيانات المطاعم المخفية تظهر للـ admin فقط.
    // ---- public catalog ----
    if (path === "catalog" && method === "GET") {
      const admin = url.searchParams.get("admin") === "1";
      if (admin && !(await isAdmin(req))) return err(401, "Unauthorized");
      const c = await loadCatalog();
      const ids = new Set(c.restaurants.filter((r) => admin || r.published).map((r) => r.id));
      const body = {
        app: "foodmap-catalog",
        restaurants: c.restaurants.filter((r) => ids.has(r.id)),
        categories: c.categories.filter((x) => ids.has(x.restaurantId)),
        dishes: c.dishes.filter((x) => ids.has(x.restaurantId)),
        settings: c.settings,
        ratings: await ratings(),
      };
      return json(body, 200, admin
        ? { "cache-control": "no-store" }
        : { "cache-control": "public, max-age=0, must-revalidate", "netlify-cdn-cache-control": "public, s-maxage=20, stale-while-revalidate=120" });
    }

    if (path === "img" || parts[0] === "img") {
      if (method !== "GET" || !parts[1]) return err(405, "Method not allowed");
      const f = await store.getBin(`img/${parts[1].replace(/[^a-zA-Z0-9-]/g, "")}`);
      if (!f) return err(404, "Not found");
      return new Response(f.data, { headers: { "content-type": f.type, "cache-control": "public, max-age=31536000, immutable" } });
    }

    // ---- public writes ----
    if (path === "orders" && method === "POST") {
      const o = orderSchema.omit({ id: true, createdAt: true, status: true }).parse(await readBody(req, 40_000));
      if (o.lines.length === 0 || o.lines.length > 80) return err(400, "Invalid order.");
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const row = { ...o, id, createdAt, status: "awaiting_customer_send" as const };
      await store.setJSON(`orders/${createdAt}_${id}`, row);
      return json(row, 201, { "cache-control": "no-store" });
    }
    if (path === "feedback" && method === "POST") {
      const b = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().max(500).default("") }).parse(await readBody(req, 4000));
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const row = { id, rating: b.rating, comment: b.comment.trim(), createdAt };
      await store.setJSON(`feedback/${createdAt}_${id}_${b.rating}`, row);
      return json(row, 201, { "cache-control": "no-store" });
    }

    // من النقطة هاذي، أي عملية تغيير في الداتا تستحق تسجيل دخول admin.
    // ---- everything below needs the admin ----
    if (!(await isAdmin(req))) return err(401, "Unauthorized");

    if (path === "catalog" && method === "PUT") {
      const b = z
        .object({
          restaurants: z.array(restaurantSchema).max(500),
          categories: z.array(categorySchema).max(5000),
          dishes: z.array(dishSchema).max(20000),
          settings: settingsSchema,
        })
        .parse(await readBody(req, 4_000_000));
      const ids = new Set(b.restaurants.map((r) => r.id));
      const cats = new Set(b.categories.map((c) => c.id));
      if (b.categories.some((c) => !ids.has(c.restaurantId)) || b.dishes.some((d) => !ids.has(d.restaurantId) || !cats.has(d.categoryId)))
        return err(400, "Catalog has items pointing to a missing restaurant or category.");
      const refs = [...b.restaurants.flatMap((r) => [r.logo, r.cover, ...r.menuImages]), ...b.dishes.map((d) => d.image)];
      if (refs.some((r) => typeof r === "string" && r.startsWith("data:"))) return err(400, "Upload images first (data URLs are not allowed).");
      await store.setJSON("catalog", { ...b, updatedAt: new Date().toISOString() });
      return json({ ok: true }, 200, { "cache-control": "no-store" });
    }

    if (path === "images" && method === "POST") {
      const b = await readBody(req, MAX_IMAGE_BYTES * 1.5);
      const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b?.dataUrl ?? ""));
      if (!m) return err(400, "Unsupported image.");
      const bytes = Uint8Array.from(atob(m[2]!), (c) => c.charCodeAt(0));
      if (bytes.length > MAX_IMAGE_BYTES) return err(413, "Image is larger than 3 MB.");
      const id = crypto.randomUUID();
      await store.setBin(`img/${id}`, bytes.buffer as ArrayBuffer, m[1]!);
      return json({ url: `/api/img/${id}` }, 201, { "cache-control": "no-store" });
    }

    if (path === "orders" && method === "GET") {
      const keys = (await store.list("orders/")).sort().reverse().slice(0, 300);
      const rows = (await Promise.all(keys.map((k) => store.getJSON(k)))).filter(Boolean);
      return json(rows, 200, { "cache-control": "no-store" });
    }
    if (parts[0] === "orders" && parts[1]) {
      const key = (await store.list("orders/")).find((k) => k.endsWith(`_${parts[1]}`));
      if (!key) return err(404, "Order not found.");
      if (method === "DELETE") {
        await store.delete(key);
        return json({ ok: true });
      }
      if (method === "PATCH") {
        const { status } = z.object({ status: orderSchema.shape.status }).parse(await readBody(req, 500));
        const cur = await store.getJSON(key);
        await store.setJSON(key, { ...cur, status });
        return json({ ok: true });
      }
    }
    if (path === "feedback" && method === "GET") {
      const keys = (await store.list("feedback/")).sort().reverse().slice(0, 500);
      const rows = (await Promise.all(keys.map((k) => store.getJSON(k)))).filter(Boolean).map((r) => feedbackSchema.parse(r));
      return json(rows, 200, { "cache-control": "no-store" });
    }
    if (parts[0] === "feedback" && parts[1] && method === "DELETE") {
      const key = (await store.list("feedback/")).find((k) => k.includes(`_${parts[1]}_`));
      if (key) await store.delete(key);
      return json({ ok: true });
    }
    return err(404, "Not found");
  }

  return async (req: Request, ip?: string) => {
    try {
      return await handle(req, ip);
    } catch (e) {
      if (e instanceof HttpError) return err(e.status, e.message);
      if (e instanceof z.ZodError) return err(400, `Invalid data: ${e.issues[0]?.path.join(".")} ${e.issues[0]?.message}`);
      console.error(e);
      return err(500, "Server error.");
    }
  };
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
