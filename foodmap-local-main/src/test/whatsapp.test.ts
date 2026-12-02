import { describe, expect, it } from "vitest";
import { buildWhatsAppMessage, buildWhatsAppUrl, normalizeWhatsAppPhone } from "@/lib/whatsapp";
import { computeTotals, toOrderLines, validateCheckout } from "@/lib/order";

describe("WhatsApp phone normalization", () => {
  it("normalizes the default demo number", () => {
    expect(normalizeWhatsAppPhone("+216 54 328 144")).toBe("21654328144");
    expect(normalizeWhatsAppPhone("(+216) 54-328-144")).toBe("21654328144");
    expect(normalizeWhatsAppPhone("0021654328144")).toBe("21654328144");
    expect(normalizeWhatsAppPhone("54 328 144")).toBe("21654328144");
  });
  it("rejects invalid numbers", () => {
    expect(normalizeWhatsAppPhone("")).toBeNull();
    expect(normalizeWhatsAppPhone("abc")).toBeNull();
    expect(normalizeWhatsAppPhone("123")).toBeNull();
  });
});

describe("order totals and message", () => {
  const cart = [
    { dishId: "a", name: "Brik", variantName: null, unitPrice: 4.5, qty: 2 },
    { dishId: "b", name: "Pizza", variantName: "Large", unitPrice: 19, qty: 1 },
  ];
  it("computes exact totals", () => {
    const t = computeTotals(cart, 3);
    expect(t).toMatchObject({ subtotal: 28, deliveryFee: 3, total: 31, itemCount: 3 });
  });
  it("builds a wa.me url with an encoded message", () => {
    const t = computeTotals(cart, 3);
    const message = buildWhatsAppMessage({
      restaurantName: "Dar Couscous", customerName: "Sami", customerPhone: "+216 22 111 222", address: "Rue 1, Sousse",
      lines: toOrderLines(cart), ...t, instructions: "No onions", reference: "FM-TEST",
    });
    const url = buildWhatsAppUrl("21654328144", message);
    expect(url.startsWith("https://wa.me/21654328144?text=")).toBe(true);
    expect(url).not.toContain(" ");
    const decoded = decodeURIComponent(url.split("?text=")[1]);
    expect(decoded).toBe(message);
    for (const s of ["Dar Couscous", "Sami", "+216 22 111 222", "Rue 1, Sousse", "Brik x 2", "Pizza (Large) x 1", "Total: 31.000 TND", "No onions", "FM-TEST"])
      expect(message).toContain(s);
  });
  it("requires name, phone, address and items", () => {
    const e = validateCheckout({ customerName: "", customerPhone: "", address: "", hasGpsLocation: false, itemCount: 0 });
    expect(Object.keys(e).sort()).toEqual(["address", "customerName", "customerPhone", "items"]);
    expect(validateCheckout({ customerName: "Sami", customerPhone: "22111222", address: "", hasGpsLocation: true, itemCount: 1 })).toEqual({});
  });
});
