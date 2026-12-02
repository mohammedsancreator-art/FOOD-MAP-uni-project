import { toast } from "sonner";
import { useCart, type CartLine } from "./cart";
import type { Restaurant } from "./data/types";
import { formatMoney } from "./order";

/** Add to cart with friendly feedback, including the "one restaurant per order" rule. */
export function useAddToCart() {
  const cart = useCart();
  return (restaurant: Pick<Restaurant, "id" | "name" | "acceptingOrders">, item: Omit<CartLine, "key" | "qty">) => {
    if (!restaurant.acceptingOrders) {
      toast.error(`${restaurant.name} is not taking orders right now.`);
      return false;
    }
    const label = `${item.name}${item.variantName ? ` (${item.variantName})` : ""}`;
    const res = cart.add(restaurant, item);
    if (res === "conflict") {
      toast.error(`Your cart has items from ${cart.restaurantName}.`, {
        description: "Orders go to one restaurant at a time.",
        action: {
          label: "Start new cart",
          onClick: () => {
            cart.add(restaurant, item, { replace: true });
            toast.success(`${label} added`, { description: `New order from ${restaurant.name}` });
          },
        },
      });
      return false;
    }
    toast.success(`${label} added`, { description: formatMoney(item.unitPrice) });
    return true;
  };
}
