import { z } from "zod";
import { DEFAULT_SECTIONS, DEFAULT_SETTINGS } from "./catalog";
import type { Backup } from "./types";

const price = z.coerce.number().finite().min(0).max(100000);
const imageRef = z.string().nullable().default(null);

export const restaurantSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000).default(""),
  categories: z.array(z.string()).default([]),
  address: z.string().max(300).default(""),
  openingHours: z.string().max(200).default(""),
  deliveryFee: price.default(0),
  deliveryTime: z.string().max(60).default(""),
  whatsappPhone: z.string().max(40).default(""),
  logo: imageRef,
  cover: imageRef,
  menuImages: z.array(z.string()).max(12).default([]),
  manualRating: z.coerce.number().min(0).max(5).nullable().default(null),
  featured: z.boolean().default(false),
  published: z.boolean().default(true),
  acceptingOrders: z.boolean().default(true),
  studentDeal: z.boolean().default(false),
  isDemo: z.boolean().default(false),
  lat: z.number().nullable().default(null),
  lng: z.number().nullable().default(null),
  sort: z.number().default(0),
  createdAt: z.string().default(() => new Date().toISOString()),
  updatedAt: z.string().default(() => new Date().toISOString()),
});

export const categorySchema = z.object({
  id: z.string().min(1),
  restaurantId: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  sort: z.number().default(0),
});

export const dishSchema = z.object({
  id: z.string().min(1),
  restaurantId: z.string().min(1),
  categoryId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(""),
  image: imageRef,
  price,
  available: z.boolean().default(true),
  variants: z.array(z.object({ id: z.string().min(1), name: z.string().trim().min(1), price })).default([]),
  badge: z.string().nullable().default(null),
  sort: z.number().default(0),
});

export const orderSchema = z.object({
  id: z.string(),
  reference: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  whatsappPhone: z.string(),
  customerName: z.string(),
  customerPhone: z.string(),
  address: z.string(),
  locationLink: z.string().nullable().default(null),
  instructions: z.string().default(""),
  lines: z.array(
    z.object({
      dishId: z.string(),
      name: z.string(),
      variantName: z.string().nullable(),
      unitPrice: z.number(),
      qty: z.number(),
      lineTotal: z.number(),
    }),
  ),
  subtotal: z.number(),
  deliveryFee: z.number(),
  total: z.number(),
  currency: z.string(),
  status: z.enum(["awaiting_customer_send", "confirmed_by_phone", "completed", "cancelled"]),
  message: z.string(),
  createdAt: z.string(),
});

export const feedbackSchema = z.object({
  id: z.string(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().default(""),
  createdAt: z.string(),
});

export const settingsSchema = z.object({
  siteName: z.string().default(DEFAULT_SETTINGS.siteName),
  heroTitle: z.string().default(DEFAULT_SETTINGS.heroTitle),
  heroSubtitle: z.string().default(DEFAULT_SETTINGS.heroSubtitle),
  announcement: z.string().default(""),
  currency: z.string().default(DEFAULT_SETTINGS.currency),
  sections: z
    .object({
      featured: z.boolean().default(true),
      map: z.boolean().default(true),
      allRestaurants: z.boolean().default(true),
      howItWorks: z.boolean().default(true),
      siteRating: z.boolean().default(true),
    })
    .default(DEFAULT_SECTIONS),
});

export const backupSchema = z.object({
  app: z.literal("foodmap"),
  version: z.literal(1),
  exportedAt: z.string(),
  restaurants: z.array(restaurantSchema),
  categories: z.array(categorySchema),
  dishes: z.array(dishSchema),
  orders: z.array(orderSchema).default([]),
  feedback: z.array(feedbackSchema).default([]),
  settings: settingsSchema.default(DEFAULT_SETTINGS),
});

/** Parse and validate a backup file. Throws an Error with a readable message. */
export function parseBackup(raw: unknown): Backup {
  const res = backupSchema.safeParse(raw);
  if (!res.success) {
    const issue = res.error.issues[0];
    throw new Error(
      `This file is not a valid FoodMap backup (${issue?.path.join(".") || "root"}: ${issue?.message}).`,
    );
  }
  const b = res.data as Backup;
  const ids = new Set(b.restaurants.map((r) => r.id));
  const catIds = new Set(b.categories.map((c) => c.id));
  if (b.categories.some((c) => !ids.has(c.restaurantId)))
    throw new Error("Backup has menu categories that point to a missing restaurant.");
  if (b.dishes.some((d) => !ids.has(d.restaurantId) || !catIds.has(d.categoryId)))
    throw new Error("Backup has dishes that point to a missing restaurant or category.");
  return b;
}
