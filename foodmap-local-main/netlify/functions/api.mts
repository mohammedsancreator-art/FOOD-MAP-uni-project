import { getStore } from "@netlify/blobs";
import { createHandler, type Store } from "../lib/api";

const blobs = getStore({ name: "foodmap", consistency: "strong" });

const store: Store = {
  getJSON: (k) => blobs.get(k, { type: "json" }) as Promise<any>,
  setJSON: async (k, v) => {
    await blobs.setJSON(k, v);
  },
  getBin: async (k) => {
    const r = await blobs.getWithMetadata(k, { type: "arrayBuffer" });
    return r ? { data: r.data, type: String(r.metadata?.["type"] ?? "image/jpeg") } : null;
  },
  setBin: async (k, data, type) => {
    await blobs.set(k, data, { metadata: { type } });
  },
  delete: (k) => blobs.delete(k),
  list: async (prefix) => (await blobs.list({ prefix })).blobs.map((b) => b.key),
};

const handler = createHandler(store, {
  ADMIN_PASSWORD: process.env["ADMIN_PASSWORD"],
  AUTH_SECRET: process.env["AUTH_SECRET"],
});

export default async (req: Request, context: { ip?: string }) => handler(req, context.ip);

export const config = { path: "/api/*" };
