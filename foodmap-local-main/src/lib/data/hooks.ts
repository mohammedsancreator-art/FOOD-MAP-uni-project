import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { getRepoMode, getRepository, type FoodMapRepository } from "./index";
import { onRemoteDataChange } from "./events";

/** All local-data queries share this prefix so one invalidation refreshes everything. */
export const FM = "fm";
const isBrowser = typeof window !== "undefined";

export const qk = {
  restaurants: [FM, "restaurants"] as const,
  restaurant: (id: string) => [FM, "restaurant", id] as const,
  categories: (rid: string) => [FM, "categories", rid] as const,
  dishes: (rid?: string) => [FM, "dishes", rid ?? "all"] as const,
  orders: [FM, "orders"] as const,
  feedback: [FM, "feedback"] as const,
  settings: [FM, "settings"] as const,
};

const repo = () => getRepository();

// Hooks هاذم يجيبو الداتا ويخليو React Query يتكفل بالكاش والتحديث.
export function useRestaurants() {
  return useQuery({ queryKey: qk.restaurants, queryFn: () => repo().listRestaurants(), enabled: isBrowser });
}
export function useRestaurant(id: string) {
  return useQuery({
    queryKey: qk.restaurant(id),
    queryFn: async () => (await repo().getRestaurant(id)) ?? null,
    enabled: isBrowser,
  });
}
export function useCategories(restaurantId: string) {
  return useQuery({ queryKey: qk.categories(restaurantId), queryFn: () => repo().listCategories(restaurantId), enabled: isBrowser });
}
export function useDishes(restaurantId?: string) {
  return useQuery({ queryKey: qk.dishes(restaurantId), queryFn: () => repo().listDishes(restaurantId), enabled: isBrowser });
}
export function useOrders() {
  return useQuery({ queryKey: qk.orders, queryFn: () => repo().listOrders(), enabled: isBrowser });
}
export function useFeedback() {
  return useQuery({ queryKey: qk.feedback, queryFn: () => repo().listFeedback(), enabled: isBrowser });
}
export function useFeedbackSummary() {
  return useQuery({ queryKey: [FM, "feedback-summary"] as const, queryFn: () => repo().getFeedbackSummary(), enabled: isBrowser });
}
export function useRepoMode() {
  return useQuery({ queryKey: [FM, "mode"] as const, queryFn: () => getRepoMode(), enabled: isBrowser, staleTime: Infinity });
}
export function useSettings() {
  return useQuery({ queryKey: qk.settings, queryFn: () => repo().getSettings(), enabled: isBrowser });
}

/**
 * Generic mutation against the repository. Refreshes every local-data query on
 * success and shows a readable error toast on failure.
 */
// نستعملو mutation وقت نزيدو ولا نبدلو ولا نحذفو معلومة، وبعدها نعملو refresh للداتا.
export function useRepoMutation<TArgs, TResult>(
  fn: (r: FoodMapRepository, args: TArgs) => Promise<TResult>,
  opts: { success?: string | ((res: TResult) => string); silentError?: boolean } = {},
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: TArgs) => fn(repo(), args),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: [FM] });
      if (opts.success) toast.success(typeof opts.success === "function" ? opts.success(res) : opts.success);
    },
    onError: (e) => {
      if (!opts.silentError) toast.error(e instanceof Error ? e.message : "Something went wrong");
    },
  });
}

/** Keeps every open tab in sync when data changes in another tab. Mount once. */
export function useDataSync() {
  const qc = useQueryClient();
  useEffect(() => onRemoteDataChange(() => void qc.invalidateQueries({ queryKey: [FM] })), [qc]);
}
