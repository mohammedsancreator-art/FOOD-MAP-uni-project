import { Star } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function Stars({ value, size = "sm", className }: { value: number; size?: "sm" | "md"; className?: string }) {
  const px = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={cn(px, value >= n - 0.25 ? "fill-gold text-gold" : value >= n - 0.75 ? "fill-gold/50 text-gold" : "text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}

/** Accessible 1–5 star picker (radio group, arrow keys supported). */
export function StarInput({ value, onChange, label = "Your rating" }: { value: number; onChange: (n: number) => void; label?: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          tabIndex={value === n || (!value && n === 1) ? 0 : -1}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowUp") {
              e.preventDefault();
              onChange(Math.min(5, (value || 0) + 1));
            }
            if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
              e.preventDefault();
              onChange(Math.max(1, (value || 2) - 1));
            }
          }}
          className="rounded-xl p-1.5 transition-transform duration-300 hover:scale-125 focus-visible:outline-2 active:scale-90"
        >
          <Star
            className={cn(
              "h-8 w-8 transition-colors duration-200",
              shown >= n ? "fill-gold text-gold drop-shadow" : "text-muted-foreground/50",
            )}
          />
        </button>
      ))}
    </div>
  );
}
