import { formatMoney } from "./order";
import type { OrderLine } from "./data/types";

/**
 * Normalize a phone number to the digits-only international format WhatsApp
 * expects in wa.me links (no "+", spaces, dashes or parentheses).
 *
 *   "+216 54 328 144" -> "21654328144"
 *   "0021654328144"   -> "21654328144"
 *   "54 328 144"      -> "21654328144" (8-digit Tunisian local number)
 *
 * Returns null when the result cannot be a valid international number.
 */
// WhatsApp يستحق رقم دولي أرقام برك؛ كان الرقم تونسي محلي نزيدولو 216.
export function normalizeWhatsAppPhone(raw: string | null | undefined, defaultCountryCode = "216"): string | null {
  if (!raw) return null;
  let digits = String(raw).replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  // Tunisian local numbers have 8 digits: add the country code.
  if (digits.length === 8 && defaultCountryCode) digits = defaultCountryCode + digits;
  if (digits.length < 10 || digits.length > 15) return null;
  if (digits.startsWith("0")) return null;
  return digits;
}

export interface WhatsAppOrderDetails {
  restaurantName: string;
  customerName: string;
  customerPhone: string;
  address: string;
  locationLink?: string | null;
  lines: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  instructions?: string;
  reference: string;
  currency?: string;
}

/** Build the human-readable order message that is pre-filled in WhatsApp. */
// نركّبو نص الطلب بطريقة واضحة باش الحريف يبعثو للمطعم على WhatsApp.
export function buildWhatsAppMessage(o: WhatsAppOrderDetails): string {
  const cur = o.currency ?? "TND";
  const money = (n: number) => formatMoney(n, cur);
  const location = [o.address.trim(), o.locationLink ? `Map: ${o.locationLink}` : ""]
    .filter(Boolean)
    .join(" — ");
  const items = o.lines.map(
    (l) => `- ${l.name}${l.variantName ? ` (${l.variantName})` : ""} x ${l.qty} — ${money(l.lineTotal)}`,
  );
  return [
    `Hello! I would like to place an order from ${o.restaurantName}.`,
    "",
    `Customer name: ${o.customerName.trim()}`,
    `Customer phone: ${o.customerPhone.trim()}`,
    `Delivery address/location: ${location}`,
    "Order:",
    ...items,
    "",
    `Subtotal: ${money(o.subtotal)}`,
    `Delivery fee: ${money(o.deliveryFee)}`,
    `Total: ${money(o.total)}`,
    "",
    `Extra instructions: ${o.instructions?.trim() || "None"}`,
    `Order reference: ${o.reference}`,
    "",
    "Please contact me by phone to confirm the order.",
  ].join("\n");
}

/** wa.me link: opens the WhatsApp app on mobile and WhatsApp Web/Desktop on computers. */
export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}

/** Direct WhatsApp Web link, offered as a fallback on desktop. */
export function buildWhatsAppWebUrl(phoneDigits: string, message: string): string {
  return `https://web.whatsapp.com/send?phone=${phoneDigits}&text=${encodeURIComponent(message)}`;
}
