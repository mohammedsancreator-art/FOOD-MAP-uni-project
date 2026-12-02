import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Bike, Check, Clock, EyeOff, MapPin, MessageCircle, Plus } from "lucide-react";
import { useCategories, useDishes, useRestaurant } from "@/lib/data/hooks";
import { useIsAdmin } from "@/lib/auth/admin-auth";
import { useAddToCart } from "@/lib/use-add-to-cart";
import { useCart } from "@/lib/cart";
import { cuisineLabel } from "@/lib/data/catalog";
import { formatMoney } from "@/lib/order";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp";
import type { Dish, Restaurant } from "@/lib/data/types";
import { SmartImage } from "@/components/site/SmartImage";
import { Stars } from "@/components/site/Stars";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/site/States";
import { Button } from "@/components/ui/button";
import { MenuPhotos } from "@/components/site/MenuPhotos";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

export const Route = createFileRoute("/restaurant/$id")({ component: RestaurantPage });

function RestaurantPage() {
  const { id } = Route.useParams();
  const rq = useRestaurant(id);
  const cq = useCategories(id);
  const dq = useDishes(id);
  const isAdmin = useIsAdmin();

  if (rq.isError) return <div className="mx-auto max-w-3xl p-6"><ErrorState error={rq.error} onRetry={() => void rq.refetch()} /></div>;
  if (rq.isPending)
    return (
      <div className="mx-auto grid max-w-6xl gap-5 p-6 md:grid-cols-3"><CardSkeleton count={3} /></div>
    );
  const r = rq.data;
  if (!r || (!r.published && !isAdmin))
    return (
      <div className="mx-auto max-w-3xl p-6">
        <EmptyState title="Restaurant not found" action={<Button asChild variant="secondary"><Link to="/">Back to all restaurants</Link></Button>}>
          It may have been removed or isn't published.
        </EmptyState>
      </div>
    );

  const cats = cq.data ?? [];
  const dishes = dq.data ?? [];
  return (
    <div className="animate-page pb-16">
      {!r.published && (
        <div className="flex items-center justify-center gap-2 bg-warning px-4 py-2 text-sm font-semibold text-warning-foreground">
          <EyeOff className="h-4 w-4" /> Preview — this restaurant is unpublished and only visible to you as admin.
        </div>
      )}
      <div className="relative h-64 md:h-80">
        <SmartImage src={r.cover} alt={`${r.name} cover`} className="absolute inset-0" imgClassName="animate-ken" eager />
        <div className="absolute inset-0 bg-scrim" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-6xl px-4 pb-6 text-forest-foreground">
          <Link to="/" className="mb-3 inline-flex items-center gap-1 text-sm text-forest-muted hover:text-forest-foreground"><ArrowLeft className="h-4 w-4" /> All restaurants</Link>
          <h1 className="animate-rise font-display text-4xl font-bold md:text-5xl">{r.name}</h1>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4">
        <div className="mt-6 grid gap-6 md:grid-cols-[1fr_auto]">
          <div>
            {r.isDemo && <p className="mb-2 inline-block rounded-full bg-secondary px-3 py-1 text-xs font-bold">Demo listing — not a real business</p>}
            <p className="max-w-2xl text-muted-foreground">{r.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {r.categories.map((c) => <span key={c} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">{cuisineLabel(c)}</span>)}
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {r.address && <li className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />{r.address}</li>}
              {r.openingHours && <li className="flex items-center gap-1.5"><Clock className="h-4 w-4" />{r.openingHours}</li>}
              <li className="flex items-center gap-1.5"><Bike className="h-4 w-4" />Delivery {formatMoney(r.deliveryFee)}{r.deliveryTime ? ` · ${r.deliveryTime}` : ""}</li>
            </ul>
          </div>
          <div className="rounded-3xl border border-border bg-card p-5 shadow-soft md:w-64">
            {r.manualRating != null ? (
              <>
                <div className="flex items-center gap-2"><Stars value={r.manualRating} size="md" /><b>{r.manualRating.toFixed(1)}</b></div>
                <p className="mt-1 text-xs text-muted-foreground">Rating set by the site admin. These are not customer reviews.</p>
              </>
            ) : <p className="text-sm text-muted-foreground">No rating yet.</p>}
            {!r.acceptingOrders && <p className="mt-3 rounded-xl bg-destructive/10 p-2 text-sm font-semibold text-destructive">Not taking orders right now.</p>}
            {!normalizeWhatsAppPhone(r.whatsappPhone) && <p className="mt-3 text-xs text-destructive">No valid WhatsApp number set for this restaurant.</p>}
          </div>
        </div>

        <MenuPhotos images={r.menuImages ?? []} name={r.name} />
        {dishes.length === 0 && !dq.isPending && (r.menuImages ?? []).length > 0 ? (
          <WhatsAppOrder restaurant={r} />
        ) : (
          <Menu restaurant={r} cats={cats} dishes={dishes} loading={cq.isPending || dq.isPending} />
        )}
        <CartBar />
      </div>
    </div>
  );
}

function Menu({ restaurant, cats, dishes, loading }: { restaurant: Restaurant; cats: { id: string; name: string }[]; dishes: Dish[]; loading: boolean }) {
  if (loading) return <div className="mt-10 grid gap-4 md:grid-cols-2"><CardSkeleton count={2} /></div>;
  if (dishes.length === 0) return <EmptyState className="mt-10" title="No dishes yet">This restaurant hasn't added a menu.</EmptyState>;
  return (
    <div className="mt-10">
      <nav className="sticky top-16 z-30 -mx-4 flex gap-2 overflow-x-auto bg-background/85 px-4 py-3 backdrop-blur" aria-label="Menu categories">
        {cats.map((c) => (
          <a key={c.id} href={`#cat-${c.id}`} className="shrink-0 rounded-full border border-border bg-card px-4 py-1.5 text-sm font-semibold transition-colors hover:border-primary/50">{c.name}</a>
        ))}
      </nav>
      {cats.map((c) => {
        const list = dishes.filter((d) => d.categoryId === c.id);
        if (!list.length) return null;
        return (
          <section key={c.id} id={`cat-${c.id}`} className="scroll-mt-32 pt-6">
            <h2 className="font-display text-2xl font-semibold">{c.name}</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {list.map((d, i) => <DishCard key={d.id} restaurant={restaurant} dish={d} index={i} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function DishCard({ restaurant, dish, index }: { restaurant: Restaurant; dish: Dish; index: number }) {
  const addToCart = useAddToCart();
  const [variantId, setVariantId] = useState(dish.variants[0]?.id ?? null);
  const [justAdded, setJustAdded] = useState(false);
  const variant = dish.variants.find((v) => v.id === variantId) ?? null;
  const price = variant ? variant.price : dish.price;
  const disabled = !dish.available || !restaurant.acceptingOrders;
  return (
    <article style={{ "--i": index } as React.CSSProperties} className="animate-rise stagger flex gap-4 rounded-3xl border border-border bg-card p-4 shadow-soft">
      <SmartImage src={dish.image} alt={dish.name} className="h-28 w-28 shrink-0 rounded-2xl" width={224} height={224} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-tight">{dish.name}</h3>
          {dish.badge && <span className="shrink-0 rounded-full bg-lime px-2 py-0.5 text-[11px] font-bold text-lime-foreground">{dish.badge}</span>}
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{dish.description}</p>
        {dish.variants.length > 0 && (
          <select className="field mt-2 py-1.5 text-sm" value={variantId ?? ""} onChange={(e) => setVariantId(e.target.value)} aria-label={`Options for ${dish.name}`}>
            {dish.variants.map((v) => <option key={v.id} value={v.id}>{v.name} — {formatMoney(v.price)}</option>)}
          </select>
        )}
        <div className="mt-auto flex items-center justify-between pt-3">
          <span className="font-bold">{formatMoney(price)}</span>
          <Button
            size="sm"
            variant={justAdded ? "whatsapp" : "default"}
            disabled={disabled}
            onClick={() => {
              if (addToCart(restaurant, { dishId: dish.id, variantId: variant?.id ?? null, name: dish.name, variantName: variant?.name ?? null, unitPrice: price, image: dish.image })) {
                setJustAdded(true);
                window.setTimeout(() => setJustAdded(false), 1300);
              }
            }}
          >
            {justAdded ? <Check key="c" className="animate-check" /> : <Plus />}
            {!dish.available ? "Unavailable" : justAdded ? "Added" : "Add"}
          </Button>
        </div>
      </div>
    </article>
  );
}

function CartBar() {
  const cart = useCart();
  if (cart.count === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
      <Button variant="whatsapp" size="lg" className="animate-pop w-full max-w-md" onClick={() => cart.setOpen(true)}>
        <MessageCircle /> Review order · {cart.count} item{cart.count > 1 ? "s" : ""}
      </Button>
    </div>
  );
}

function WhatsAppOrder({ restaurant }: { restaurant: Restaurant }) {
  const phone = normalizeWhatsAppPhone(restaurant.whatsappPhone);
  if (!phone || !restaurant.acceptingOrders) return null;
  return (
    <div className="mt-8">
      <Button asChild variant="whatsapp" size="lg">
        <a href={buildWhatsAppUrl(phone, `Hello! I would like to order from ${restaurant.name}.`)} target="_blank" rel="noopener noreferrer">
          <MessageCircle /> Order on WhatsApp
        </a>
      </Button>
    </div>
  );
}
