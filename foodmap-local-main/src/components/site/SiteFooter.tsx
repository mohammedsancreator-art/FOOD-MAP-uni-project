import { Link } from "@tanstack/react-router";
import { ArrowRight, HeartHandshake, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "./Reveal";

const cols: { h: string; items: { label: string; hash?: string; to?: "/admin" }[] }[] = [
  { h: "Explore", items: [{ label: "All restaurants", hash: "restaurants" }, { label: "Popular dishes", hash: "menu" }, { label: "Student perks", hash: "student" }, { label: "Nearby map", hash: "map" }] },
  { h: "How it works", items: [{ label: "Pick your dishes", hash: "how" }, { label: "Send on WhatsApp", hash: "how" }, { label: "Restaurant confirms by phone", hash: "how" }] },
  { h: "Owners", items: [{ label: "Admin dashboard", to: "/admin" }] },
];

export function SiteFooter() {
  return (
    <footer className="bg-forest text-forest-foreground">
      <Reveal className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-10 px-6 py-20">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-lime">Your next good find is waiting</p>
          <h2 className="mt-4 text-4xl font-extrabold leading-tight md:text-5xl">A whole neighborhood<br />of delicious possibilities.</h2>
          <p className="mt-4 text-forest-foreground/80">Find your favorites. Support your locals. Make every meal a good one.</p>
          <Button asChild variant="lime" size="xl" className="mt-8">
            <Link to="/" hash="restaurants">Browse restaurants <ArrowRight className="btn-arrow" /></Link>
          </Button>
        </div>
        <div className="animate-float rotate-3 rounded-3xl bg-lime p-8 text-lime-foreground shadow-glow [--r:3deg]">
          <HeartHandshake className="h-8 w-8" strokeWidth={1.5} />
          <p className="mt-6 text-3xl font-extrabold leading-tight">Made for you.<br />Good for local.</p>
          <p className="mt-3 text-sm">Every order makes a little difference.</p>
        </div>
      </Reveal>
      <div className="mx-auto grid max-w-7xl gap-10 border-t border-forest-foreground/15 px-6 py-14 md:grid-cols-4">
        <div>
          <p className="flex items-center gap-2 text-2xl font-extrabold"><MapPin className="h-7 w-7" strokeWidth={1.5} />FoodMap</p>
          <p className="mt-4 text-sm text-forest-foreground/80">Good food brings us closer. Order straight from local kitchens on WhatsApp.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <p className="font-bold">{c.h}</p>
            <ul className="mt-4 space-y-3 text-sm text-forest-foreground/80">
              {c.items.map((i) => (
                <li key={i.label}>
                  {i.to ? (
                    <Link to={i.to} className="transition-colors hover:text-lime">{i.label}</Link>
                  ) : (
                    <Link to="/" {...(i.hash ? { hash: i.hash } : {})} className="transition-colors hover:text-lime">{i.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="px-4 pb-8 text-center text-sm font-semibold text-forest-foreground/80">Made by Sourour</p>
    </footer>
  );
}
