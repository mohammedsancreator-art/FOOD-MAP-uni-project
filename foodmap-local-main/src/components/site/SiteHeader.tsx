import { Link } from "@tanstack/react-router";
import { Heart, LogIn, LogOut, Map as MapIcon, MapPin, ShieldCheck, ShoppingBag, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { useFavorites } from "@/lib/favorites";
import { useRestaurants, useSettings } from "@/lib/data/hooks";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { customerAuth, useCustomer } from "@/lib/auth/customer-auth";

const navLink =
  "relative text-sm font-semibold text-foreground/80 transition-colors hover:text-primary after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-full after:origin-left after:scale-x-0 after:rounded-full after:bg-primary after:transition-transform after:duration-300 hover:after:scale-x-100";

export function SiteHeader() {
  const cart = useCart();
  const favs = useFavorites();
  const settings = useSettings();
  const restaurants = useRestaurants();
  const name = settings.data?.siteName ?? "FoodMap";
  const customer = useCustomer();

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-6 sm:px-6 sm:py-4">
        <Link to="/" className="group flex items-center gap-1.5 text-xl font-extrabold text-foreground sm:gap-2 sm:text-2xl">
          <MapPin className="h-7 w-7 transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-12" strokeWidth={1.5} />
          {name}
        </Link>
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Main">
          <Link to="/" hash="top" className="text-sm font-bold text-primary">Discover</Link>
          <Link to="/" hash="restaurants" className={navLink}>Restaurants</Link>
          <Link to="/" hash="menu" className={navLink}>Popular dishes</Link>
          <Link to="/" hash="student" className={navLink}>Student perks</Link>
          <Button asChild size="sm" className="px-3">
            <Link to="/" hash="map"><MapIcon />Nearby map</Link>
          </Button>
          <Button variant="secondary" size="sm" className="px-3" onClick={() => cart.setOpen(true)}>
            <ShoppingCart />Order
          </Button>
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
          <IconBtn
            label="Favorites"
            badge={favs.length}
            onClick={() => {
              const names = favs.map((id) => restaurants.data?.find((r) => r.id === id)?.name).filter(Boolean);
              toast(names.length ? `Favorites: ${names.join(", ")}` : "No favorites yet — tap a heart on a restaurant");
            }}
          >
            <Heart className="h-4 w-4" />
          </IconBtn>
          <IconBtn label={`Open cart, ${cart.count} items`} badge={cart.count} onClick={() => cart.setOpen(true)}>
            <ShoppingBag className="h-4 w-4" />
          </IconBtn>
          {customer ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button aria-label="My account" className="grid h-10 w-10 place-items-center rounded-full bg-lime text-sm font-extrabold text-lime-foreground shadow-glow transition-transform hover:scale-110 active:scale-90">
                  {(customer.name.trim()[0] ?? "☺").toUpperCase()}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate">{customer.name || "My account"}</p>
                  <p className="text-xs font-normal text-muted-foreground">{customer.phone}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link to="/login" search={{ edit: true }}><MapPin /> Edit name & location</Link></DropdownMenuItem>
                <DropdownMenuItem onClick={() => { customerAuth.signOut(); toast("You're logged out."); }}><LogOut /> Log out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild variant="lime" size="default" className="px-3.5 sm:px-5">
              <Link to="/login"><LogIn />Log in</Link>
            </Button>
          )}
          <Button asChild variant="default" size="default" className="hidden px-4 sm:inline-flex sm:px-5">
            <Link to="/admin"><ShieldCheck />Admin</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function IconBtn({ children, label, onClick, badge }: { children: React.ReactNode; label: string; onClick: () => void; badge?: number }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="relative rounded-full bg-secondary p-2.5 text-secondary-foreground transition-all duration-300 hover:-translate-y-0.5 hover:scale-110 hover:bg-accent hover:shadow-soft active:scale-90 focus-visible:outline-2"
    >
      {children}
      {!!badge && (
        <span key={badge} className="animate-bump absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
          {badge}
        </span>
      )}
    </button>
  );
}
