import { useSyncExternalStore } from "react";
import { getRepoMode } from "@/lib/data";
import { adminToken } from "@/lib/data/remote-repository";

/**
 * Admin authentication.
 *
 * ⚠️ DEVELOPMENT-ONLY. The local build checks a fixed password in the browser
 * and remembers the unlock for the current tab session. This is NOT secure
 * production authentication: anyone with access to the code can read the
 * password, and the data it protects lives in this browser anyway.
 *
 * When moving online, replace `devAdminAuth` with a provider that verifies
 * credentials on a server (e.g. real user accounts with an admin role).
 */
export interface AdminAuthProvider {
  readonly mode: "development-only" | "server";
  isAuthenticated(): boolean;
  signIn(password: string): Promise<boolean>;
  signOut(): void;
  subscribe(listener: () => void): () => void;
}

/** DEVELOPMENT-ONLY password. Change or replace before any public deployment. */
export const DEV_ADMIN_PASSWORD = "123456";
const KEY = "foodmap-admin-unlocked";

function createDevAdminAuth(): AdminAuthProvider {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  return {
    mode: "development-only",
    isAuthenticated() {
      if (typeof window === "undefined") return false;
      try {
        return window.sessionStorage.getItem(KEY) === "1";
      } catch {
        return false;
      }
    },
    async signIn(password: string) {
      let ok: boolean;
      if ((await getRepoMode()) === "remote") {
        // Online: the password is checked by the server (ADMIN_PASSWORD env var on Netlify).
        const res = await fetch("/api/admin/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) });
        const body = (await res.json().catch(() => null)) as { token?: string; error?: string } | null;
        if (res.status === 503 || res.status === 429) throw new Error(body?.error ?? "Admin login unavailable.");
        ok = res.ok && !!body?.token;
        if (ok) adminToken.set(body!.token!);
      } else {
        ok = password === DEV_ADMIN_PASSWORD;
      }
      if (ok) {
        try {
          window.sessionStorage.setItem(KEY, "1");
        } catch {
          /* ignore */
        }
        notify();
      }
      return ok;
    },
    signOut() {
      adminToken.clear();
    },
    subscribe(listener) {
      listeners.add(listener);
      window.addEventListener(adminToken.EVENT, listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener(adminToken.EVENT, listener);
      };
    },
  };
}

export const adminAuth: AdminAuthProvider = createDevAdminAuth();

export function useIsAdmin() {
  return useSyncExternalStore(
    adminAuth.subscribe,
    () => adminAuth.isAuthenticated(),
    () => false,
  );
}
