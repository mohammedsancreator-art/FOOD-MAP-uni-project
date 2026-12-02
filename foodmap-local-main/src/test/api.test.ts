// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createHandler, type Store } from "../../netlify/lib/api";

function memStore(): Store {
  const j = new Map<string, unknown>();
  const b = new Map<string, { data: ArrayBuffer; type: string }>();
  return {
    getJSON: async (k) => (j.has(k) ? structuredClone(j.get(k)) : null),
    setJSON: async (k, v) => void j.set(k, structuredClone(v)),
    getBin: async (k) => b.get(k) ?? null,
    setBin: async (k, data, type) => void b.set(k, { data, type }),
    delete: async (k) => void j.delete(k),
    list: async (p) => [...j.keys()].filter((k) => k.startsWith(p)),
  };
}
const call = (h: ReturnType<typeof createHandler>, path: string, init: RequestInit & { token?: string } = {}) =>
  h(new Request(`https://x.test/api/${path}`, { ...init, headers: { "content-type": "application/json", ...(init.token ? { authorization: `Bearer ${init.token}` } : {}) } }));

describe("Netlify API", () => {
  const h = createHandler(memStore(), { ADMIN_PASSWORD: "s3cret" });
  let token = "";

  it("serves demo catalog before anything is saved, and hides nothing public", async () => {
    const r = await call(h, "catalog");
    const body = await r.json();
    expect(body.app).toBe("foodmap-catalog");
    expect(body.restaurants).toHaveLength(6);
  });

  it("rejects admin routes without a token and wrong passwords", async () => {
    expect((await call(h, "orders")).status).toBe(401);
    expect((await call(h, "catalog", { method: "PUT", body: "{}" })).status).toBe(401);
    expect((await call(h, "admin/login", { method: "POST", body: JSON.stringify({ password: "nope" }) })).status).toBe(401);
    const ok = await call(h, "admin/login", { method: "POST", body: JSON.stringify({ password: "s3cret" }) });
    token = (await ok.json()).token;
    expect(token).toMatch(/^\d+\.[0-9a-f]{64}$/);
  });

  it("refuses login when ADMIN_PASSWORD is not configured", async () => {
    const r = await call(createHandler(memStore(), {}), "admin/login", { method: "POST", body: JSON.stringify({ password: "x" }) });
    expect(r.status).toBe(503);
  });

  it("saves a catalog (with menu photo), hides unpublished from the public", async () => {
    const admin = await (await call(h, "catalog?admin=1", { token })).json();
    const [a, b, ...rest] = admin.restaurants;
    const put = await call(h, "catalog", {
      method: "PUT",
      token,
      body: JSON.stringify({
        restaurants: [{ ...a, menuImages: ["/api/img/abc"] }, { ...b, published: false }],
        categories: admin.categories.filter((c: any) => [a.id, b.id].includes(c.restaurantId)),
        dishes: admin.dishes.filter((d: any) => [a.id, b.id].includes(d.restaurantId)),
        settings: admin.settings,
      }),
    });
    expect(put.status).toBe(200);
    expect(rest.length).toBe(4);
    const pub = await (await call(h, "catalog")).json();
    expect(pub.restaurants).toHaveLength(1);
    expect(pub.restaurants[0].menuImages).toEqual(["/api/img/abc"]);
    expect((await call(h, "catalog?admin=1", { token })).status).toBe(200);
    const bad = await call(h, "catalog", { method: "PUT", token, body: JSON.stringify({ restaurants: [{ ...a, logo: "data:image/png;base64,AAAA" }], categories: [], dishes: [], settings: admin.settings }) });
    expect(bad.status).toBe(400);
  });

  it("stores and serves uploaded images", async () => {
    const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
    const up = await call(h, "images", { method: "POST", token, body: JSON.stringify({ dataUrl: png }) });
    const { url } = await up.json();
    const img = await h(new Request(`https://x.test${url}`));
    expect(img.headers.get("content-type")).toBe("image/png");
    expect(img.headers.get("cache-control")).toContain("immutable");
    expect((await call(h, "images", { method: "POST", token, body: JSON.stringify({ dataUrl: "data:text/html;base64,AAAA" }) })).status).toBe(400);
  });

  it("takes public orders and feedback; only admin reads them", async () => {
    const order = {
      reference: "FM-1", restaurantId: "r", restaurantName: "R", whatsappPhone: "+21654328144", customerName: "A", customerPhone: "54328144",
      address: "x", locationLink: null, instructions: "", lines: [{ dishId: "d", name: "Dish", variantName: null, unitPrice: 5, qty: 2, lineTotal: 10 }],
      subtotal: 10, deliveryFee: 3, total: 13, currency: "TND", message: "hi",
    };
    const made = await (await call(h, "orders", { method: "POST", body: JSON.stringify(order) })).json();
    expect(made.status).toBe("awaiting_customer_send");
    expect(await (await call(h, "orders", { token })).json()).toHaveLength(1);
    await call(h, `orders/${made.id}`, { method: "PATCH", token, body: JSON.stringify({ status: "completed" }) });
    expect((await (await call(h, "orders", { token })).json())[0].status).toBe("completed");
    await call(h, "feedback", { method: "POST", body: JSON.stringify({ rating: 5, comment: "great" }) });
    await call(h, "feedback", { method: "POST", body: JSON.stringify({ rating: 3, comment: "" }) });
    expect((await call(h, "feedback", { method: "POST", body: JSON.stringify({ rating: 9 }) })).status).toBe(400);
    expect((await (await call(h, "catalog")).json()).ratings).toEqual({ count: 2, sum: 8 });
    expect((await call(h, "feedback")).status).toBe(401);
  });
});
