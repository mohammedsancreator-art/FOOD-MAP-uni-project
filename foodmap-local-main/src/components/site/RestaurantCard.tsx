import { Link } from "@tanstack/react-router";
import { ArrowRight, Clock, Heart, MapPin, Star } from "lucide-react";
import type { Restaurant } from "@/lib/data/types";
import { cuisineLabel } from "@/lib/data/catalog";
import { formatMoney } from "@/lib/order";
import { toggleFavorite, useFavorites } from "@/lib/favorites";
import { cn } from "@/lib/utils";
import { SmartImage } from "./SmartImage";

export function RestaurantCard({ r, index = 0, onViewMap }: { r: Restaurant; index?: number; onViewMap?: (id: string) => void }) {
  const favs = useFavorites();
  const fav = favs.includes(r.id);
  return (
    <article
      style={{ "--i": index } as React.CSSProperties}
      className="group animate-rise stagger card-lift overflow-hidden rounded-2xl border border-border bg-card"
    >
      <div className="relative">
        <Link to="/restaurant/$id" params={{ id: r.id }} aria-label={`Open ${r.name}`}>
          <SmartImage src={r.cover} alt={`${r.name} cover`} className="h-56" imgClassName="img-zoom" />
        </Link>
        <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-1.5">
          {r.isDemo && <span className="rounded-full bg-card px-3 py-1 text-[10px] font-bold uppercase">Demo listing</span>}
          {r.studentDeal && <span className="rounded-full bg-lime px-3 py-1 text-[10px] font-bold uppercase text-lime-foreground">Student deal</span>}
          {!r.published && <span className="rounded-full bg-warning px-3 py-1 text-[10px] font-bold uppercase text-warning-foreground">Unpublished</span>}
          {!r.acceptingOrders && <span className="rounded-full bg-destructive px-3 py-1 text-[10px] font-bold uppercase text-destructive-foreground">Orders paused</span>}
        </div>
        <button
          onClick={() => toggleFavorite(r.id)}
          aria-label={fav ? `Remove ${r.name} from favorites` : `Add ${r.name} to favorites`}
          aria-pressed={fav}
          className="absolute right-4 top-4 rounded-full bg-card p-2 shadow-soft transition-transform duration-300 hover:scale-110 active:scale-90"
        >
          <Heart key={String(fav)} className={cn("h-4 w-4", fav && "animate-heart fill-primary text-primary")} />
        </button>
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-xl font-bold">{r.name}</h3>
          {r.manualRating != null && (
            <span className="flex shrink-0 items-center gap-1 text-xs font-semibold" title="Rating set by the site admin — not customer reviews">
              <Star className="h-3.5 w-3.5 fill-gold text-gold" />{r.manualRating.toFixed(1)}
            </span>
          )}
        </div>
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
        <p className="mt-2 text-xs font-semibold text-muted-foreground">{r.categories.map(cuisineLabel).join(" · ")}</p>
        {r.openingHours && (
          <p className="mt-2 flex items-center gap-1 text-sm"><Clock className="h-4 w-4 text-primary" /><span className="text-muted-foreground">{r.openingHours}</span></p>
        )}
        <p className="mt-2 text-sm text-muted-foreground">{r.deliveryTime ? `${r.deliveryTime} · ` : ""}Delivery {formatMoney(r.deliveryFee)}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <Link to="/restaurant/$id" params={{ id: r.id }} className="inline-flex items-center gap-1 text-sm font-bold text-primary">
            View menu <ArrowRight className="btn-arrow h-4 w-4" />
          </Link>
          {onViewMap && r.lat != null && (
            <button onClick={() => onViewMap(r.id)} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-muted-foreground transition-colors hover:bg-secondary hover:text-primary">
              <MapPin className="h-3.5 w-3.5" /> View on map
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
