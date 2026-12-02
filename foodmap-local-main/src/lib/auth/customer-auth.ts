import { useSyncExternalStore } from "react";

/**
 * Customer account (phone-number login).
 *
 * There is no SMS/WhatsApp code: the customer types a valid phone number, then
 * saves a name and delivery location. Everything is kept in this browser so
 * checkout can be pre-filled. Nothing here is shared with other devices.
 */
export interface CustomerProfile {
  /** E.164, e.g. +21654328144 */
  phone: string;
  name: string;
  address: string;
  coords: { lat: number; lng: number } | null;
}

export interface CustomerSession extends CustomerProfile {
  signedInAt: number;
  expiresAt: number;
}

const SESSION_DAYS = 30;

const SESSION_KEY = "foodmap-customer-session";
const PROFILES_KEY = "foodmap-customer-profiles";

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedValue: CustomerSession | null = null;

function read(): CustomerSession | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  try {
    const v = raw ? (JSON.parse(raw) as CustomerSession) : null;
    cachedValue = v && v.phone && v.expiresAt > Date.now() ? v : null;
  } catch {
    cachedValue = null;
  }
  return cachedValue;
}

function write(v: CustomerSession | null) {
  try {
    if (v) window.localStorage.setItem(SESSION_KEY, JSON.stringify(v));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable (private mode) — session lasts until reload */
    cachedRaw = undefined;
    cachedValue = v;
  }
  listeners.forEach((l) => l());
}

function readProfiles(): Record<string, Partial<CustomerProfile>> {
  try {
    return JSON.parse(window.localStorage.getItem(PROFILES_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export const customerAuth = {
  get: read,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /** Profile previously saved in this browser for a phone number (so returning customers skip the form). */
  savedProfile(phone: string): Partial<CustomerProfile> | null {
    if (typeof window === "undefined") return null;
    return readProfiles()[phone] ?? null;
  },
  signIn(phone: string) {
    const saved = this.savedProfile(phone);
    write({
      phone,
      signedInAt: Date.now(),
      expiresAt: Date.now() + SESSION_DAYS * 86_400_000,
      name: saved?.name ?? "",
      address: saved?.address ?? "",
      coords: saved?.coords ?? null,
    });
  },
  saveProfile(p: Pick<CustomerProfile, "name" | "address" | "coords">) {
    const cur = read();
    if (!cur) return;
    try {
      const all = readProfiles();
      all[cur.phone] = { name: p.name, address: p.address, coords: p.coords };
      window.localStorage.setItem(PROFILES_KEY, JSON.stringify(all));
    } catch {
      /* ignore */
    }
    write({ ...cur, ...p });
  },
  signOut() {
    write(null);
  },
};

export function useCustomer() {
  return useSyncExternalStore(customerAuth.subscribe, read, () => null);
}

/** Profile is complete when we know the name and where to deliver. */
export function isProfileComplete(
  p:
    | Pick<CustomerProfile, "name" | "address" | "coords">
    | Partial<CustomerProfile>
    | null
    | undefined,
) {
  return !!p && (p.name ?? "").trim().length >= 2 && (!!(p.address ?? "").trim() || !!p.coords);
}

export function mapLink(c: { lat: number; lng: number }) {
  return `https://www.google.com/maps?q=${c.lat},${c.lng}`;
}

/** Best-effort street address from GPS (OpenStreetMap). Returns "" if offline/unavailable. */
export async function reverseGeocode(c: { lat: number; lng: number }): Promise<string> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${c.lat}&lon=${c.lng}`,
      { signal: ctrl.signal, headers: { Accept: "application/json" } },
    );
    clearTimeout(t);
    if (!res.ok) return "";
    const j = (await res.json()) as { display_name?: string };
    return (j.display_name ?? "").split(",").slice(0, 4).join(",").trim();
  } catch {
    return "";
  }
}

export interface Country {
  code: string;
  name: string;
  dial: string;
  flag: string;
}

export const COUNTRIES: Country[] = [
  { code: "TN", name: "Tunisia", dial: "216", flag: "🇹🇳" },
  { code: "DZ", name: "Algeria", dial: "213", flag: "🇩🇿" },
  { code: "MA", name: "Morocco", dial: "212", flag: "🇲🇦" },
  { code: "LY", name: "Libya", dial: "218", flag: "🇱🇾" },
  { code: "EG", name: "Egypt", dial: "20", flag: "🇪🇬" },
  { code: "FR", name: "France", dial: "33", flag: "🇫🇷" },
  { code: "IT", name: "Italy", dial: "39", flag: "🇮🇹" },
  { code: "DE", name: "Germany", dial: "49", flag: "🇩🇪" },
  { code: "GB", name: "United Kingdom", dial: "44", flag: "🇬🇧" },
  { code: "SA", name: "Saudi Arabia", dial: "966", flag: "🇸🇦" },
  { code: "AE", name: "UAE", dial: "971", flag: "🇦🇪" },
  { code: "QA", name: "Qatar", dial: "974", flag: "🇶🇦" },
  { code: "TR", name: "Türkiye", dial: "90", flag: "🇹🇷" },
  { code: "US", name: "United States / Canada", dial: "1", flag: "🇺🇸" },
];

/** Builds "+<dial><national>" from the form fields; strips a leading 0 / repeated dial code. */
export function buildPhone(country: Country, national: string): string | null {
  let d = national.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith(country.dial) && d.length > country.dial.length + 6)
    d = d.slice(country.dial.length);
  d = d.replace(/^0+/, "");
  const full = country.dial + d;
  if (d.length < 6 || full.length > 15) return null;
  // Tunisian numbers: 8 digits starting with 2, 3, 4, 5, 7 or 9.
  if (country.code === "TN" && !/^[234579]\d{7}$/.test(d)) return null;
  return `+${full}`;
}
