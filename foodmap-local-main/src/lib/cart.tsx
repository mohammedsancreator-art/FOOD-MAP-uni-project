import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export interface CartLine {
  key: string;
  dishId: string;
  variantId: string | null;
  name: string;
  variantName: string | null;
  unitPrice: number;
  qty: number;
  image: string | null;
}

interface CartState {
  restaurantId: string | null;
  restaurantName: string | null;
  lines: CartLine[];
}

export type AddResult = "added" | "conflict";

interface CartApi extends CartState {
  hydrated: boolean;
  count: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (
    restaurant: { id: string; name: string },
    item: Omit<CartLine, "key" | "qty">,
    opts?: { replace?: boolean },
  ) => AddResult;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Replace lines after reconciling with the latest menu (prices/availability). */
  replaceLines: (lines: CartLine[]) => void;
}

// المفتاح هذا نستعملوه باش نلقاو panier متاع الحريف في localStorage وقت يرجع للموقع.
const EMPTY: CartState = { restaurantId: null, restaurantName: null, lines: [] };
const MAX_QTY = 99;

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CartState>(EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);
  const loaded = useRef(false);

  // أول ما التطبيق يفتح، نرجّعو panier القديم من المتصفح كان موجود.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartState;
        if (Array.isArray(parsed.lines)) setState(parsed);
      }
    } catch {
      /* corrupted cart: start fresh */
    }
    loaded.current = true;
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota errors */
    }
  }, [state]);

  // نزيدو أكلة للـ panier. ما نخلطوش طلبات من مطاعم مختلفة في نفس panier.
  const add: CartApi["add"] = useCallback(
    (restaurant, item, opts) => {
      if (!opts?.replace && state.restaurantId && state.restaurantId !== restaurant.id && state.lines.length > 0) {
        return "conflict";
      }
      const key = `${item.dishId}:${item.variantId ?? "base"}`;
      setState((s) => {
        const base = s.restaurantId === restaurant.id ? s.lines : [];
        const ex = base.find((l) => l.key === key);
        const lines = ex
          ? base.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1), unitPrice: item.unitPrice } : l))
          : [...base, { ...item, key, qty: 1 }];
        return { restaurantId: restaurant.id, restaurantName: restaurant.name, lines };
      });
      return "added";
    },
    [state.restaurantId, state.lines.length],
  );

  // نبدلو الكمية، وإذا ولات صفر نحذفو الأكلة من panier.
  const setQty = useCallback((key: string, qty: number) => {
    setState((s) => {
      const lines = s.lines
        .map((l) => (l.key === key ? { ...l, qty: Math.max(0, Math.min(MAX_QTY, Math.floor(qty))) } : l))
        .filter((l) => l.qty > 0);
      return lines.length ? { ...s, lines } : EMPTY;
    });
  }, []);

  const remove = useCallback((key: string) => {
    setState((s) => {
      const lines = s.lines.filter((l) => l.key !== key);
      return lines.length ? { ...s, lines } : EMPTY;
    });
  }, []);

  const clear = useCallback(() => setState(EMPTY), []);
  const replaceLines = useCallback(
    (lines: CartLine[]) => setState((s) => (lines.length ? { ...s, lines } : EMPTY)),
    [],
  );

  const value = useMemo<CartApi>(
    () => ({
      ...state,
      hydrated,
      count: state.lines.reduce((n, l) => n + l.qty, 0),
      open,
      setOpen,
      add,
      setQty,
      remove,
      clear,
      replaceLines,
    }),
    [state, hydrated, open, add, setQty, remove, clear, replaceLines],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
