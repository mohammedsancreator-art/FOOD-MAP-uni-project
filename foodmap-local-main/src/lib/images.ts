import bowl from "@/assets/bowl.webp";
import brik from "@/assets/brik.webp";
import burger from "@/assets/burger.webp";
import coffee from "@/assets/coffee.webp";
import couscous from "@/assets/couscous.webp";
import croissants from "@/assets/croissants.webp";
import falafel from "@/assets/falafel.webp";
import fish from "@/assets/fish.webp";
import pesto from "@/assets/pesto.webp";
import pizza from "@/assets/pizza.webp";
import type { ImageRef } from "./data/types";

export const IMAGE_PRESETS: Record<string, string> = {
  couscous,
  brik,
  pizza,
  pesto,
  burger,
  bowl,
  falafel,
  croissants,
  coffee,
  fish,
};

/** Resolve a stored image reference to a URL the browser can display. */
export function resolveImage(ref: ImageRef | undefined): string | null {
  if (!ref) return null;
  if (ref.startsWith("preset:")) return IMAGE_PRESETS[ref.slice(7)] ?? null;
  if (ref.startsWith("data:image/") || ref.startsWith("https://") || ref.startsWith("http://") || ref.startsWith("/"))
    return ref;
  return IMAGE_PRESETS[ref] ?? null;
}

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

/**
 * Read an uploaded image, downscale it and return a compact JPEG/PNG data URL
 * that can be stored in IndexedDB and included in JSON backups.
 */
export async function fileToDataUrl(file: File, maxSize = 1400, quality = 0.84): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file (JPG, PNG or WebP).");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("That image is larger than 12 MB. Please choose a smaller one.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("This image could not be read."));
      el.src = url;
    });
    const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image processing is not supported in this browser.");
    ctx.drawImage(img, 0, 0, w, h);
    const keepAlpha = file.type === "image/png" || file.type === "image/webp";
    return canvas.toDataURL(keepAlpha ? "image/png" : "image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
