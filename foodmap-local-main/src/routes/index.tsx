import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight, ArrowUpRight, ChefHat, Check, ChevronLeft, ChevronRight, Coffee, Croissant, Crosshair, Fish, GraduationCap,
  Maximize2, MapPin, Minimize2, MessageCircle, PhoneCall, Pizza, Plus, Salad, Sandwich, Search, Sparkles,
  Star, Store, Tag, UtensilsCrossed, X,
} from "lucide-react";
import hero from "@/assets/hero.webp";
import students from "@/assets/students.webp";
import { useDishes, useFeedbackSummary, useRepoMutation, useRestaurants, useSettings } from "@/lib/data/hooks";
import { CUISINES, DEFAULT_CENTER, DEFAULT_SETTINGS } from "@/lib/data/catalog";
import { useAddToCart } from "@/lib/use-add-to-cart";
import { formatMoney } from "@/lib/order";
import { RestaurantCard } from "@/components/site/RestaurantCard";
import { Reveal } from "@/components/site/Reveal";
import { SmartImage } from "@/components/site/SmartImage";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/site/States";
import { StarInput, Stars } from "@/components/site/Stars";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Restaurant } from "@/lib/data/types";

const FoodMap = lazy(() => import("@/components/FoodMap"));

export const Route = createFileRoute("/")({ component: Index });

type Sort = "recommended" | "rating" | "fee" | "name";
type MapFilter = "all" | "restaurants" | "bakeries" | "student";

const OLD_DEFAULT_TITLE = "Good food, right around you.";
const NEW_DEFAULT_TITLE = "Good food.\nGreat finds.\nRight around you.";
const CRAVING_ICONS: Record<string, typeof Sparkles> = {
  tunisian: UtensilsCrossed, pizza: Pizza, burgers: Sandwich, healthy: Salad, bakery: Croissant,
  coffee: Coffee, "street-food": Sandwich, seafood: Fish, pasta: UtensilsCrossed,
};
const isBakery = (r: Restaurant) => r.categories.includes("bakery") || r.categories.includes("coffee");
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
const PER_PAGE = 3;

function Index() {
  const rq = useRestaurants();
  const dq = useDishes();
  const sq = useSettings();
  const fq = useFeedbackSummary();
  const settings = sq.data ?? DEFAULT_SETTINGS;
  const s = settings.sections;

  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState<Sort>("recommended");
  const [page, setPage] = useState(0);
  const [mapFilter, setMapFilter] = useState<MapFilter>("all");
  const [fullMap, setFullMap] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [center, setCenter] = useState<[number, number]>(DEFAULT_CENTER);
  const [showMe, setShowMe] = useState(false);
  const [client, setClient] = useState(false);
  useEffect(() => setClient(true), []);
  useEffect(() => {
    if (!fullMap) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setFullMap(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [fullMap]);

  const published = useMemo(() => (rq.data ?? []).filter((r) => r.published), [rq.data]);
  const usedCats = useMemo(() => CUISINES.filter((c) => published.some((r) => r.categories.includes(c.id))), [published]);

  // البحث يفتش في اسم المطعم والعنوان والتصنيف وحتى أسماء الأكلات.
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const dishText = new Map<string, string>();
    for (const d of dq.data ?? []) dishText.set(d.restaurantId, `${dishText.get(d.restaurantId) ?? ""} ${d.name} ${d.description}`.toLowerCase());
    const list = published.filter((r) => {
      if (cat !== "all" && !r.categories.includes(cat)) return false;
      if (!term) return true;
      const labels = r.categories.map((c) => CUISINES.find((x) => x.id === c)?.label ?? c).join(" ");
      return `${r.name} ${r.description} ${r.address} ${labels} ${dishText.get(r.id) ?? ""}`.toLowerCase().includes(term);
    });
    if (sort === "rating") list.sort((a, b) => (b.manualRating ?? -1) - (a.manualRating ?? -1));
    if (sort === "fee") list.sort((a, b) => a.deliveryFee - b.deliveryFee);
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [published, dq.data, q, cat, sort]);

  // نقسمو النتائج لصفحات، وكل صفحة فيها 3 مطاعم.
  const pages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const safePage = Math.min(page, pages - 1);
  const shown = results.slice(safePage * PER_PAGE, safePage * PER_PAGE + PER_PAGE);

  const mapPlaces = useMemo(
    () =>
      published
        .filter((r) => r.lat != null && r.lng != null)
        .filter((r) => (mapFilter === "all" ? true : mapFilter === "student" ? r.studentDeal : mapFilter === "bakeries" ? isBakery(r) : !isBakery(r)))
        .map((r) => ({
          id: r.id, name: r.name, kind: isBakery(r) ? "bakery" : "restaurant",
          tags: r.categories.map((c) => CUISINES.find((x) => x.id === c)?.label ?? c).join(" · "), rating: r.manualRating != null ? r.manualRating.toFixed(1) : "–",
          eta: r.deliveryTime, lat: r.lat as number, lng: r.lng as number,
        })),
    [published, mapFilter],
  );

  const ratingCount = fq.data?.count ?? 0;
  const avg = fq.data?.average ?? 0;
  const studentSpots = published.filter((r) => r.studentDeal);
  const title = settings.heroTitle === OLD_DEFAULT_TITLE ? NEW_DEFAULT_TITLE : settings.heroTitle;

  // ناخذو موقع المستخدم كان عطى الإذن، وبعد نوسّطو الخريطة عليه.
  function locate() {
    if (!("geolocation" in navigator)) return void toast.error("Location isn't supported on this device.");
    toast.loading("Finding you…", { id: "locate" });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCenter([p.coords.latitude, p.coords.longitude]);
        setShowMe(true);
        toast.success("Found you! Here's what's cooking nearby", { id: "locate" });
        scrollTo("map");
      },
      () => toast.error("Couldn't get your location", { id: "locate" }),
      { timeout: 12000 },
    );
  }
  const viewOnMap = (id: string) => { setActiveId(id); setMapFilter("all"); scrollTo("map"); };
  const chooseCat = (id: string) => { setCat(id); setPage(0); };

  return (
    <div id="top" className="animate-page min-h-screen bg-background">
      {/* HERO */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-12 lg:grid-cols-2">
        <div>
          <span className="animate-rise inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-xs font-bold uppercase text-secondary-foreground">
            <MapPin className="h-3.5 w-3.5" />Your neighborhood, on the menu
          </span>
          {settings.announcement && <p className="animate-pop mt-3 inline-block rounded-full bg-lime px-4 py-1.5 text-sm font-bold text-lime-foreground">{settings.announcement}</p>}
          <h1 className="animate-rise stagger mt-6 whitespace-pre-line text-5xl font-extrabold leading-[1.02] text-foreground md:text-7xl" style={{ "--i": 1 } as React.CSSProperties}>{title}</h1>
          <p className="animate-rise stagger mt-6 max-w-lg text-lg text-muted-foreground" style={{ "--i": 2 } as React.CSSProperties}>{settings.heroSubtitle}</p>
          <form
            onSubmit={(e) => { e.preventDefault(); setPage(0); scrollTo("restaurants"); }}
            className="animate-rise stagger mt-8 flex items-center gap-2 rounded-full border border-border bg-card p-2 pl-5 shadow-lg transition-shadow duration-300 focus-within:shadow-glow"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            <Search className="h-5 w-5 text-muted-foreground" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search restaurants, cuisines or dishes" aria-label="Search restaurants and dishes" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-secondary"><X className="h-4 w-4" /></button>}
            <Button type="submit" size="lg" className="h-12">Find food <ArrowRight className="btn-arrow" /></Button>
          </form>
          <p className="mt-3 pl-4 text-xs text-muted-foreground">
            <button onClick={locate} className="inline-flex items-center gap-1 font-bold text-primary transition-transform hover:translate-x-0.5"><Crosshair className="h-3.5 w-3.5" />Use my current location</button> · See what's cooking nearby
          </p>
          <div className="mt-8 flex items-center gap-3">
            <div className="flex text-foreground">{[...Array(5)].map((_, i) => <Star key={i} className={cn("h-4 w-4", avg >= i + 0.5 ? "fill-gold text-gold" : "text-muted-foreground/40")} />)}</div>
            <p className="text-xs text-muted-foreground">{ratingCount ? `${avg.toFixed(1)} / 5 from ${ratingCount} rating${ratingCount > 1 ? "s" : ""}` : "Be the first to rate this website"}</p>
          </div>
        </div>
        <div className="relative">
          <img src={hero} alt="Table of local dishes" width={1152} height={1024} className="animate-ken aspect-[1.1] w-full rounded-[3rem] rounded-bl-[2rem] object-cover shadow-lift" />
          <div className="animate-float absolute -top-4 left-0 rounded-2xl bg-lime px-5 py-3 text-lg font-extrabold leading-tight text-lime-foreground shadow-glow [--r:-6deg]">Big on local.<br />Full of flavor.</div>
          <button onClick={() => scrollTo("restaurants")} className="card-lift absolute -bottom-6 left-8 right-8 flex items-center gap-4 rounded-2xl bg-card p-4 text-left shadow-xl">
            <span className="rounded-xl bg-secondary p-3"><UtensilsCrossed className="h-5 w-5 text-primary" /></span>
            <span className="flex-1"><b className="block">Your next favorite is closer.</b><span className="text-xs text-muted-foreground">Independent kitchens. Freshly made. All nearby.</span></span>
            <ArrowUpRight className="h-5 w-5" />
          </button>
        </div>
      </section>

      <div className="mt-10 bg-secondary">
        <div className="mx-auto grid max-w-7xl gap-4 px-6 py-5 text-sm font-semibold md:grid-cols-3">
          <span className="flex items-center justify-center gap-2"><Store className="h-4 w-4" />Your local favorites, all in one place</span>
          <span className="flex items-center justify-center gap-2"><GraduationCap className="h-4 w-4" />Student budget? We get it.</span>
          <span className="flex items-center justify-center gap-2"><MessageCircle className="h-4 w-4" />Order straight on WhatsApp</span>
        </div>
      </div>

      {/* MAP */}
      {s.map && (
        <section id="map" className="bg-forest text-forest-foreground">
          <div className="mx-auto max-w-7xl px-6 py-16">
            <Reveal className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold uppercase text-lime"><MapPin className="h-4 w-4" />Explore your neighborhood</p>
                <h2 className="mt-3 text-4xl font-extrabold">Find places near you.</h2>
                <p className="mt-3 max-w-lg text-forest-foreground/80">Browse the interactive map to discover restaurants and bakeries. Demo pin positions are placeholders; map tiles need internet.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(["all", "restaurants", "bakeries", "student"] as MapFilter[]).map((f) => (
                  <button key={f} onClick={() => setMapFilter(f)} aria-pressed={mapFilter === f} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-all duration-300 hover:-translate-y-0.5 active:scale-95", mapFilter === f ? "bg-lime text-lime-foreground shadow-glow" : "bg-forest-soft hover:bg-forest-soft/70")}>{f === "student" ? "Student deals" : f}</button>
                ))}
              </div>
            </Reveal>
            <div className={cn("bg-mint", fullMap ? "fixed inset-0 z-[1100]" : "relative isolate mt-10 h-[460px] overflow-hidden rounded-3xl shadow-lift")}>
              {client ? (
                <Suspense fallback={<div className="skeleton h-full" />}>
                  <FoodMap key={fullMap ? "f" : "s"} center={center} places={mapPlaces} activeId={activeId} onSelect={setActiveId} showMe={showMe} />
                </Suspense>
              ) : <div className="skeleton h-full" />}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[500] flex items-end justify-between bg-gradient-to-t from-forest/80 to-transparent p-6">
                <div className="flex gap-6 text-sm font-bold text-forest-foreground">
                  <span className="flex items-center gap-2"><Store className="h-4 w-4" />{mapPlaces.length} places</span>
                  <span className="flex items-center gap-2"><Tag className="h-4 w-4" />{studentSpots.length} student deals</span>
                </div>
                <Button variant="lime" className="pointer-events-auto" onClick={() => setFullMap((v) => !v)}>
                  {fullMap ? <><Minimize2 />Close full map</> : <><Maximize2 />Open full map</>}
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* CRAVINGS + RESTAURANTS */}
      {s.allRestaurants && (
        <section id="restaurants" className="mx-auto max-w-7xl scroll-mt-20 px-6 py-16">
          <Reveal className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-3xl font-extrabold">What are you craving?</h2>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Sort by</span>
              <select className="field w-auto rounded-full py-2" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="recommended">Recommended</option>
                <option value="rating">Rating (admin-set)</option>
                <option value="fee">Delivery fee</option>
                <option value="name">Name</option>
              </select>
            </label>
          </Reveal>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7" role="group" aria-label="Filter by category">
            {[{ id: "all", label: "All cravings" }, ...usedCats].map(({ id, label }, i) => {
              const Icon = id === "all" ? Sparkles : CRAVING_ICONS[id] ?? Sparkles;
              return (
                <button key={id} onClick={() => chooseCat(id)} aria-pressed={cat === id} style={{ "--i": i } as React.CSSProperties}
                  className={cn("group animate-rise stagger flex items-center justify-center gap-2 rounded-xl border px-3 py-5 text-sm font-semibold transition-all duration-300 hover:-translate-y-1 hover:shadow-soft active:scale-95", cat === id ? "border-primary bg-primary text-primary-foreground shadow-lift" : "border-border bg-card hover:border-primary")}>
                  <Icon className="h-5 w-5 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-125" strokeWidth={1.5} />{label}
                </button>
              );
            })}
          </div>

          <div className="mt-16">
            <p className="text-xs font-bold uppercase text-primary">The neighborhood edit</p>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="mt-2 text-4xl font-extrabold">Meet your new regulars.</h2>
                <p className="mt-2 text-muted-foreground">Independent spots, big flavors. Demo listings are examples you can replace from the admin.</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon-sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)} aria-label="Previous"><ChevronLeft /></Button>
                <span className="text-sm font-semibold">{safePage + 1} / {pages}</span>
                <Button variant="outline" size="icon-sm" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)} aria-label="Next"><ChevronRight /></Button>
              </div>
            </div>
            <div className="mt-8 grid gap-6 md:grid-cols-3" aria-live="polite">
              {rq.isError ? (
                <div className="md:col-span-3"><ErrorState error={rq.error} onRetry={() => void rq.refetch()} /></div>
              ) : rq.isPending ? (
                <CardSkeleton count={3} />
              ) : shown.length === 0 ? (
                <div className="md:col-span-3">
                  <EmptyState title="No restaurants match" action={<Button variant="secondary" onClick={() => { setQ(""); chooseCat("all"); }}>Clear filters</Button>}>Try a different search or craving.</EmptyState>
                </div>
              ) : (
                shown.map((r, i) => <RestaurantCard key={`${safePage}-${r.id}`} r={r} index={i} {...(s.map ? { onViewMap: viewOnMap } : {})} />)
              )}
            </div>
          </div>
        </section>
      )}

      <PopularDishes restaurants={published} />

      {/* STUDENT */}
      <section id="student" className="mx-auto max-w-7xl px-6 pb-16">
        <Reveal className="grid overflow-hidden rounded-3xl bg-secondary lg:grid-cols-2">
          <div className="p-8 md:p-12">
            <p className="flex items-center gap-2 text-xs font-bold uppercase"><GraduationCap className="h-4 w-4" />Less spending. More good food.</p>
            <h2 className="mt-6 text-4xl font-extrabold leading-tight md:text-5xl">Big appetite.<br />Student-sized budget.</h2>
            <p className="mt-6 text-muted-foreground">Look for the <b>Student deal</b> badge. Offers are set by each restaurant, so ask when they call to confirm your order.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {studentSpots.map((r) => (
                <Link key={r.id} to="/restaurant/$id" params={{ id: r.id }} className="rounded-full bg-card px-4 py-2 text-sm font-bold shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent">{r.name}</Link>
              ))}
              {studentSpots.length === 0 && <span className="text-sm text-muted-foreground">No student deals right now.</span>}
            </div>
            {s.map && <Button className="mt-8" size="lg" onClick={() => { setMapFilter("student"); scrollTo("map"); }}>Show student deals on the map <ArrowRight className="btn-arrow" /></Button>}
          </div>
          <div className="relative min-h-80">
            <img src={students} alt="Students sharing drinks" loading="lazy" width={1024} height={768} className="absolute inset-0 h-full w-full object-cover" />
            <div className="animate-float absolute left-8 top-8 flex h-32 w-32 flex-col items-center justify-center rounded-full bg-lime text-lime-foreground shadow-glow [--r:-6deg]"><Sparkles className="h-7 w-7" /><span className="mt-1 text-xs font-bold uppercase">Student deals</span></div>
          </div>
        </Reveal>
      </section>

      {/* HOW */}
      {s.howItWorks && (
        <section id="how" className="mx-auto grid max-w-7xl gap-10 px-6 pb-20 text-center md:grid-cols-3">
          {[
            { i: ChefHat, t: "Pick your dishes", d: "Open a restaurant and add what you're craving to your cart." },
            { i: MessageCircle, t: "Send it on WhatsApp", d: "Enter your details; we pre-fill the message. You press Send in WhatsApp." },
            { i: PhoneCall, t: "Restaurant confirms", d: "The restaurant calls you to confirm. Opening WhatsApp alone doesn't confirm an order." },
          ].map(({ i: Icon, t, d }, n) => (
            <Reveal key={t} delay={n}>
              <div className="group mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-primary transition-all duration-500 hover:rotate-6 hover:scale-110 hover:bg-lime"><Icon className="h-7 w-7" /></div>
              <h3 className="mt-5 text-2xl font-extrabold">{t}</h3>
              <p className="mt-3 text-muted-foreground">{d}</p>
            </Reveal>
          ))}
        </section>
      )}

      {s.siteRating && <SiteRating count={ratingCount} avg={avg} />}
    </div>
  );
}

function PopularDishes({ restaurants }: { restaurants: Restaurant[] }) {
  const dq = useDishes();
  const addToCart = useAddToCart();
  const [added, setAdded] = useState<string | null>(null);
  const byId = useMemo(() => new Map(restaurants.map((r) => [r.id, r])), [restaurants]);
  const dishes = useMemo(
    () => (dq.data ?? []).filter((d) => d.available && byId.get(d.restaurantId)?.acceptingOrders).sort((a, b) => a.price - b.price).slice(0, 8),
    [dq.data, byId],
  );
  if (dishes.length === 0) return null;
  return (
    <section id="menu" className="mx-auto max-w-7xl scroll-mt-20 px-6 pb-16">
      <Reveal>
        <p className="text-xs font-bold uppercase text-primary">Small prices. Big cravings.</p>
        <h2 className="mt-2 text-4xl font-extrabold">A little hungry? A lot to love.</h2>
        <p className="mt-2 text-muted-foreground">The most affordable dishes across all restaurants.</p>
      </Reveal>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {dishes.map((d, i) => {
          const r = byId.get(d.restaurantId)!;
          const hasVariants = d.variants.length > 0;
          return (
            <Reveal key={d.id} delay={i % 4} as="article" className="group">
              <div className="relative overflow-hidden rounded-2xl">
                <SmartImage src={d.image} alt={d.name} className="h-52 rounded-2xl" imgClassName="img-zoom" width={992} height={672} />
                {d.badge && <span className="absolute left-3 top-3 rounded-full bg-card px-3 py-1 text-[11px] font-bold">{d.badge}</span>}
              </div>
              <h3 className="mt-4 text-lg font-bold">{d.name}</h3>
              <Link to="/restaurant/$id" params={{ id: r.id }} className="text-sm text-muted-foreground hover:text-primary">{r.name}</Link>
              <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{d.description}</p>
              <div className="mt-3 flex items-center justify-between">
                <b className="text-lg">{hasVariants ? "from " : ""}{formatMoney(hasVariants ? Math.min(...d.variants.map((v) => v.price)) : d.price)}</b>
                {hasVariants ? (
                  <Button asChild size="sm" variant="secondary"><Link to="/restaurant/$id" params={{ id: r.id }}>Options <ArrowRight className="btn-arrow" /></Link></Button>
                ) : (
                  <Button
                    size="icon" variant={added === d.id ? "whatsapp" : "secondary"} aria-label={`Add ${d.name}`}
                    onClick={() => {
                      if (addToCart(r, { dishId: d.id, variantId: null, name: d.name, variantName: null, unitPrice: d.price, image: d.image })) {
                        setAdded(d.id);
                        window.setTimeout(() => setAdded((x) => (x === d.id ? null : x)), 1300);
                      }
                    }}
                  >
                    {added === d.id ? <Check key="c" className="animate-check" /> : <Plus />}
                  </Button>
                )}
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function SiteRating({ count, avg }: { count: number; avg: number }) {
  const add = useRepoMutation((r, a: { rating: number; comment: string }) => r.addFeedback(a.rating, a.comment), { success: "Thanks for your feedback!" });
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  return (
    <section className="mx-auto max-w-7xl px-6 pb-16">
      <Reveal className="rounded-3xl border border-border bg-card p-6 shadow-soft md:p-10">
        <h2 className="text-3xl font-extrabold">Rate this website</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {count ? <>Average <b>{avg.toFixed(1)}</b> / 5 from <b>{count}</b> rating{count > 1 ? "s" : ""}. </> : "No ratings yet. "}
          Ratings are stored locally and are only visible in this browser until a shared database is connected.
        </p>
        {count > 0 && <Stars value={avg} size="md" className="mt-2" />}
        <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); if (rating) add.mutate({ rating, comment }, { onSuccess: () => { setRating(0); setComment(""); } }); }}>
          <StarInput value={rating} onChange={setRating} label="Rate the website from 1 to 5 stars" />
          <textarea className="field max-w-xl" rows={2} maxLength={500} placeholder="Optional comment" value={comment} onChange={(e) => setComment(e.target.value)} />
          <div><Button type="submit" disabled={!rating || add.isPending}>{add.isPending ? "Saving…" : "Submit rating"}</Button></div>
        </form>
      </Reveal>
    </section>
  );
}
