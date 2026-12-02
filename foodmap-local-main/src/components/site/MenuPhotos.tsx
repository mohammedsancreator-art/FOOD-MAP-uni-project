import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { resolveImage } from "@/lib/images";

/** Thumbnails of the printed menu with a full-screen viewer (arrows / Esc / swipe-friendly). */
export function MenuPhotos({ images, name }: { images: string[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const urls = images.map((i) => resolveImage(i)).filter((u): u is string => !!u);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % urls.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + urls.length) % urls.length));
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, urls.length]);
  if (!urls.length) return null;
  return (
    <section className="mt-10" aria-label="Menu photos">
      <h2 className="font-display text-2xl font-semibold">Menu</h2>
      <p className="mt-1 text-sm text-muted-foreground">Tap a photo to view it full size.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {urls.map((u, i) => (
          <button key={u} type="button" onClick={() => setOpen(i)} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft transition-transform hover:-translate-y-0.5 active:scale-95">
            <img src={u} alt={`${name} menu, page ${i + 1}`} loading="lazy" decoding="async" className="aspect-[3/4] w-full object-cover" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div role="dialog" aria-modal="true" aria-label={`${name} menu`} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-3" onClick={() => setOpen(null)}>
          <button type="button" aria-label="Close" className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white" onClick={() => setOpen(null)}><X className="h-6 w-6" /></button>
          {urls.length > 1 && (
            <>
              <button type="button" aria-label="Previous" className="absolute left-3 rounded-full bg-white/15 p-2 text-white" onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + urls.length) % urls.length); }}><ChevronLeft className="h-6 w-6" /></button>
              <button type="button" aria-label="Next" className="absolute right-3 rounded-full bg-white/15 p-2 text-white" onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % urls.length); }}><ChevronRight className="h-6 w-6" /></button>
            </>
          )}
          <img src={urls[open]} alt={`${name} menu, page ${open + 1}`} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </section>
  );
}
