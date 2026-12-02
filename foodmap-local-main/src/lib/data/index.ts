import { IndexedDbRepository } from "./indexeddb-repository";
import { probeRemote, RemoteRepository } from "./remote-repository";
import type { FoodMapRepository } from "./repository";

export type RepoMode = "remote" | "local";

let implPromise: Promise<{ mode: RepoMode; repo: FoodMapRepository }> | null = null;

// نقررو مرة وحدة: نستعملو API متاع Netlify كان موجود، وإلا نخزنو الداتا في الجهاز.
function resolveImpl() {
  if (!implPromise) {
    implPromise = probeRemote()
      .then((payload) =>
        payload
          ? { mode: "remote" as const, repo: new RemoteRepository(payload) as FoodMapRepository }
          : { mode: "local" as const, repo: new IndexedDbRepository() as FoodMapRepository },
      )
      .catch((e) => {
        implPromise = null;
        throw e;
      });
  }
  return implPromise;
}

/** "remote" = shared Netlify backend. "local" = this browser only (local dev or static-only hosting). */
export async function getRepoMode(): Promise<RepoMode> {
  return (await resolveImpl()).mode;
}

let proxy: FoodMapRepository | null = null;

/** Returns the active data repository (browser only). It picks the backend on first use. */
// بقية التطبيق تتعامل مع نفس الواجهة، وما يهمهاش وين قاعدة تتخزن الداتا.
export function getRepository(): FoodMapRepository {
  if (typeof window === "undefined") {
    throw new Error("FoodMap data is only available in the browser.");
  }
  if (!proxy) {
    proxy = new Proxy({} as FoodMapRepository, {
      get:
        (_t, prop) =>
        (...args: unknown[]) =>
          resolveImpl().then(({ repo }) => (repo as unknown as Record<string, (...a: unknown[]) => unknown>)[prop as string]!(...args)),
    });
  }
  return proxy;
}

export type { FoodMapRepository } from "./repository";
export { DataError } from "./repository";
export * from "./types";
