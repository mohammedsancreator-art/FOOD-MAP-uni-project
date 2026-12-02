import type { OrderLine } from "./data/types";

/** Work in millimes (1 TND = 1000 millimes) to avoid floating-point errors. */
// الأسعار بالدينار التونسي فيها 3 أرقام بعد الفاصلة، لذلك نحسبو بالمليم لتفادي أخطاء الكسور.
const toMil = (n: number) => Math.round(n * 1000);
const fromMil = (n: number) => n / 1000;

export function formatMoney(amount: number, currency = "TND") {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${safe.toFixed(3)} ${currency}`;
}

export interface CartLineLike {
  dishId: string;
  name: string;
  variantName: string | null;
  unitPrice: number;
  qty: number;
}

export function toOrderLines(lines: CartLineLike[]): OrderLine[] {
  return lines
    .filter((l) => l.qty > 0 && Number.isFinite(l.unitPrice) && l.unitPrice >= 0)
    .map((l) => ({
      dishId: l.dishId,
      name: l.name,
      variantName: l.variantName,
      unitPrice: fromMil(toMil(l.unitPrice)),
      qty: Math.floor(l.qty),
      lineTotal: fromMil(toMil(l.unitPrice) * Math.floor(l.qty)),
    }));
}

// نحسبو ثمن الماكلة + معلوم التوصيل + المجموع وعدد القطع.
export function computeTotals(lines: CartLineLike[], deliveryFee: number) {
  const subtotalMil = lines.reduce(
    (s, l) => s + (l.qty > 0 && Number.isFinite(l.unitPrice) ? toMil(l.unitPrice) * Math.floor(l.qty) : 0),
    0,
  );
  const feeMil = subtotalMil > 0 && Number.isFinite(deliveryFee) && deliveryFee > 0 ? toMil(deliveryFee) : 0;
  return {
    subtotal: fromMil(subtotalMil),
    deliveryFee: fromMil(feeMil),
    total: fromMil(subtotalMil + feeMil),
    itemCount: lines.reduce((s, l) => s + Math.max(0, Math.floor(l.qty)), 0),
  };
}

export interface CheckoutInput {
  customerName: string;
  customerPhone: string;
  address: string;
  hasGpsLocation: boolean;
  itemCount: number;
}

export type CheckoutErrors = Partial<Record<"customerName" | "customerPhone" | "address" | "items", string>>;

// قبل ما نبعثو الطلب، نتثبتو اللي الاسم والتليفون والعنوان والـ panier صحيحين.
export function validateCheckout(i: CheckoutInput): CheckoutErrors {
  const e: CheckoutErrors = {};
  if (i.customerName.trim().length < 2) e.customerName = "Please enter your name.";
  const digits = i.customerPhone.replace(/\D/g, "");
  if (!i.customerPhone.trim()) e.customerPhone = "Please enter a phone number the restaurant can call.";
  else if (digits.length < 8 || digits.length > 15)
    e.customerPhone = "Enter a valid phone number (at least 8 digits).";
  if (!i.address.trim() && !i.hasGpsLocation)
    e.address = "Please enter your delivery address, or share your location.";
  if (i.itemCount <= 0) e.items = "Your cart is empty.";
  return e;
}

/** Short human-friendly reference, e.g. FM-261026-7KQ2. */
export function generateOrderReference(date = new Date()) {
  const y = String(date.getFullYear()).slice(2);
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `FM-${y}${m}${d}-${code}`;
}
