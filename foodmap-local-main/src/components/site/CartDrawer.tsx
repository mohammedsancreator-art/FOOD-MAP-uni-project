import { useEffect, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { LocateFixed, Minus, Plus, Trash2, MessageCircle, AlertTriangle, ShoppingBag, LogIn } from "lucide-react";
import { useCustomer } from "@/lib/auth/customer-auth";
import { useCart, type CartLine } from "@/lib/cart";
import { useDishes, useRepoMutation, useRestaurant } from "@/lib/data/hooks";
import {
  computeTotals,
  formatMoney,
  generateOrderReference,
  toOrderLines,
  validateCheckout,
  type CheckoutErrors,
} from "@/lib/order";
import { buildWhatsAppMessage, buildWhatsAppUrl, normalizeWhatsAppPhone } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SmartImage } from "./SmartImage";

interface Sent {
  url: string;
  reference: string;
  blocked: boolean;
}

export function CartDrawer() {
  const cart = useCart();
  const restaurantQ = useRestaurant(cart.restaurantId ?? "");
  const dishesQ = useDishes(cart.restaurantId ?? undefined);
  const createOrder = useRepoMutation((r, o: Parameters<typeof r.createOrder>[0]) => r.createOrder(o), { silentError: true });

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [sent, setSent] = useState<Sent | null>(null);

  const customer = useCustomer();

  // Logged-in customers: pre-fill name, phone and delivery location (only into empty fields).
  useEffect(() => {
    if (!customer) return;
    setName((v) => v || customer.name);
    setPhone((v) => v || customer.phone);
    setAddress((v) => v || customer.address);
    setCoords((v) => v ?? customer.coords);
  }, [customer]);

  const restaurant = restaurantQ.data ?? null;
  const totals = computeTotals(cart.lines, restaurant?.deliveryFee ?? 0);
  const waPhone = normalizeWhatsAppPhone(restaurant?.whatsappPhone);

  // Keep prices/availability in sync with the latest menu edited in the admin.
  useEffect(() => {
    if (!cart.open || !dishesQ.data || !cart.restaurantId) return;
    const byId = new Map(dishesQ.data.map((d) => [d.id, d]));
    const next: CartLine[] = [];
    let changed = false;
    for (const l of cart.lines) {
      const d = byId.get(l.dishId);
      const v = d && l.variantId ? d.variants.find((x) => x.id === l.variantId) : null;
      if (!d || !d.available || (l.variantId && !v)) {
        changed = true;
        continue;
      }
      const price = v ? v.price : d.price;
      if (price !== l.unitPrice || d.name !== l.name) {
        changed = true;
        next.push({ ...l, unitPrice: price, name: d.name });
      } else next.push(l);
    }
    if (changed) {
      cart.replaceLines(next);
      toast.info("Your cart was updated to match the latest menu.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.open, dishesQ.data]);

  function locate() {
    if (!("geolocation" in navigator)) {
      toast.error("Location isn't supported on this device. Please type your address.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCoords({ lat: p.coords.latitude, lng: p.coords.longitude });
        setLocating(false);
        setErrors((e) => {
          const { address: _address, ...rest } = e;
          return rest;
        });
        toast.success("Location added to your order.");
      },
      () => {
        setLocating(false);
        toast.error("We couldn't get your location. Please type your address instead.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs = validateCheckout({
      customerName: name,
      customerPhone: phone,
      address,
      hasGpsLocation: !!coords,
      itemCount: totals.itemCount,
    });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (!restaurant || !waPhone) return;
    if (!restaurant.acceptingOrders) {
      toast.error(`${restaurant.name} is not taking orders right now.`);
      return;
    }
    const reference = generateOrderReference();
    const lines = toOrderLines(cart.lines);
    const locationLink = coords ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}` : null;
    const message = buildWhatsAppMessage({
      restaurantName: restaurant.name,
      customerName: name,
      customerPhone: phone,
      address,
      locationLink,
      lines,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      total: totals.total,
      instructions: notes,
      reference,
    });
    const url = buildWhatsAppUrl(waPhone, message);
    // Open synchronously inside the click/submit handler so popup blockers allow it.
    const w = window.open(url, "_blank");
    if (w) w.opener = null;
    setSent({ url, reference, blocked: !w });
    createOrder.mutate({
      reference,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      whatsappPhone: waPhone,
      customerName: name.trim(),
      customerPhone: phone.trim(),
      address: address.trim(),
      locationLink,
      instructions: notes.trim(),
      lines,
      subtotal: totals.subtotal,
      deliveryFee: totals.deliveryFee,
      total: totals.total,
      currency: "TND",
      message,
    });
  }

  function finish() {
    cart.clear();
    setSent(null);
    setNotes("");
    cart.setOpen(false);
  }

  const empty = cart.lines.length === 0;

  return (
    <Sheet open={cart.open} onOpenChange={cart.setOpen}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5 text-left">
          <SheetTitle className="font-display text-2xl">Your order</SheetTitle>
          <SheetDescription>{cart.restaurantName ? `From ${cart.restaurantName}` : "Nothing here yet"}</SheetDescription>
        </SheetHeader>

        {sent ? (
          <div className="animate-rise space-y-4 p-5">
            <div className="rounded-2xl border border-warning-foreground/20 bg-warning p-4 text-sm text-warning-foreground">
              <p className="font-semibold">WhatsApp {sent.blocked ? "was blocked by your browser" : "should now be open"} — your order is NOT sent yet.</p>
              <p className="mt-1">
                Press <b>Send</b> in WhatsApp to deliver the message. The restaurant will confirm your order by phone. Reference: <b>{sent.reference}</b>
              </p>
            </div>
            <Button asChild variant="whatsapp" size="lg" className="w-full">
              <a href={sent.url} target="_blank" rel="noopener noreferrer">
                <MessageCircle /> Open WhatsApp again
              </a>
            </Button>
            <Button variant="outline" className="w-full" onClick={finish}>
              I sent it — clear my cart
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setSent(null)}>
              Back to my order
            </Button>
          </div>
        ) : empty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <ShoppingBag className="h-10 w-10 text-muted-foreground" />
            <p className="font-display text-xl">Your cart is empty</p>
            <p className="text-sm text-muted-foreground">Add dishes from a restaurant menu to start an order.</p>
            <Button asChild variant="secondary" onClick={() => cart.setOpen(false)}>
              <Link to="/">Browse restaurants</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
            <ul className="divide-y divide-border px-5">
              {cart.lines.map((l) => (
                <li key={l.key} className="animate-page flex items-center gap-3 py-3">
                  <SmartImage src={l.image} alt={l.name} className="h-14 w-14 shrink-0 rounded-xl" width={112} height={112} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{l.name}</p>
                    {l.variantName && <p className="text-xs text-muted-foreground">{l.variantName}</p>}
                    <p className="text-xs text-muted-foreground">{formatMoney(l.unitPrice)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="outline" size="icon-sm" aria-label={`Remove one ${l.name}`} onClick={() => cart.setQty(l.key, l.qty - 1)}>
                      <Minus />
                    </Button>
                    <span key={l.qty} className="animate-bump w-6 text-center text-sm font-bold" aria-live="polite">{l.qty}</span>
                    <Button type="button" variant="outline" size="icon-sm" aria-label={`Add one ${l.name}`} onClick={() => cart.setQty(l.key, l.qty + 1)}>
                      <Plus />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${l.name}`} onClick={() => cart.remove(l.key)}>
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-3 border-t border-border p-5">
              <Row label="Subtotal" value={formatMoney(totals.subtotal)} />
              <Row label="Delivery fee" value={formatMoney(totals.deliveryFee)} />
              <Row label="Total" value={formatMoney(totals.total)} strong />
            </div>

            <div className="space-y-3 border-t border-border p-5">
              {customer ? (
                <p className="rounded-xl bg-mint px-3 py-2 text-xs font-medium text-primary">
                  Logged in as <b>{customer.phone}</b> — your details are filled in. You can still edit them for this order.
                </p>
              ) : (
                <Link
                  to="/login"
                  onClick={() => cart.setOpen(false)}
                  className="flex items-center gap-2 rounded-xl bg-lime/40 px-3 py-2 text-xs font-semibold text-lime-foreground transition-colors hover:bg-lime/70"
                >
                  <LogIn className="h-4 w-4" /> Log in with your phone to fill these in automatically
                </Link>
              )}
              <label className="block text-sm font-semibold">
                Your name *
                <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.customerName} autoComplete="name" />
                {errors.customerName && <span role="alert" className="text-xs text-destructive">{errors.customerName}</span>}
              </label>
              <label className="block text-sm font-semibold">
                Your phone (so the restaurant can call you) *
                <input className="field mt-1" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!errors.customerPhone} autoComplete="tel" />
                {errors.customerPhone && <span role="alert" className="text-xs text-destructive">{errors.customerPhone}</span>}
              </label>
              <label className="block text-sm font-semibold">
                Delivery address *
                <textarea className="field mt-1" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} aria-invalid={!!errors.address} autoComplete="street-address" />
                {errors.address && <span role="alert" className="text-xs text-destructive">{errors.address}</span>}
              </label>
              <Button type="button" variant="outline" size="sm" onClick={locate} disabled={locating}>
                <LocateFixed /> {coords ? "Location added — update" : locating ? "Locating…" : "Use my current location"}
              </Button>
              {coords && <p className="text-xs text-muted-foreground">A map link to your device location will be added to the message. You can still edit the address.</p>}
              <label className="block text-sm font-semibold">
                Extra instructions (optional)
                <textarea className="field mt-1" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </div>

            <div className="mt-auto space-y-3 border-t border-border bg-card p-5">
              {restaurant && !waPhone && (
                <p role="alert" className="flex gap-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  This restaurant has no valid WhatsApp number yet, so we can't open WhatsApp. Please contact them another way.
                </p>
              )}
              {restaurant && !restaurant.acceptingOrders && (
                <p role="alert" className="text-sm text-destructive">This restaurant is not taking orders right now.</p>
              )}
              <Button type="submit" variant="whatsapp" size="lg" className="w-full" disabled={!restaurant || !waPhone || !restaurant.acceptingOrders}>
                <MessageCircle /> Order on WhatsApp
              </Button>
              <p className="text-xs text-muted-foreground">
                This opens WhatsApp with your order pre-filled. Nothing is sent until you press Send there, and the restaurant confirms by phone.
              </p>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between text-sm ${strong ? "text-base font-bold" : "text-muted-foreground"}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
