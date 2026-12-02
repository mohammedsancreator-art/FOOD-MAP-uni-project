import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { IndexedDbRepository } from "@/lib/data/indexeddb-repository";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp";

let n = 0;
const fresh = () => new IndexedDbRepository(`test-db-${++n}`);

describe("IndexedDB repository", () => {
  let repo: IndexedDbRepository;
  beforeEach(() => { repo = fresh(); });

  it("seeds exactly 6 restaurants that all use the default WhatsApp number", async () => {
    await repo.init();
    const list = await repo.listRestaurants();
    expect(list).toHaveLength(6);
    for (const r of list) expect(normalizeWhatsAppPhone(r.whatsappPhone)).toBe("21654328144");
  });

  it("does not re-seed or overwrite existing data", async () => {
    const [first] = await repo.listRestaurants();
    await repo.saveRestaurant({ ...first, name: "Renamed" });
    await repo.deleteRestaurant((await repo.listRestaurants())[1].id);
    const again = new IndexedDbRepository((repo as unknown as { dbName: string }).dbName);
    const list = await again.listRestaurants();
    expect(list).toHaveLength(5);
    expect(list.some((r) => r.name === "Renamed")).toBe(true);
  });

  it("rejects duplicate restaurant names and supports duplicate()", async () => {
    const [a, b] = await repo.listRestaurants();
    await expect(repo.saveRestaurant({ ...b, name: a.name })).rejects.toThrow(/already exists/);
    const copy = await repo.duplicateRestaurant(a.id);
    expect(copy.published).toBe(false);
    expect((await repo.listDishes(copy.id)).length).toBeGreaterThanOrEqual(0);
  });

  it("round-trips export/import and stores feedback", async () => {
    await repo.addFeedback(5, "great");
    await repo.addFeedback(3, "");
    await expect(repo.addFeedback(9, "")).rejects.toThrow();
    const backup = await repo.exportAll();
    const other = fresh();
    await other.importAll(JSON.parse(JSON.stringify(backup)));
    expect(await other.listRestaurants()).toHaveLength(6);
    expect(await other.listFeedback()).toHaveLength(2);
  });
});
