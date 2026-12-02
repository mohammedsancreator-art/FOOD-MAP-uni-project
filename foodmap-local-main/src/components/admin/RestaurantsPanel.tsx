import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Copy, Eye, EyeOff, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useRepoMutation, useRestaurants } from "@/lib/data/hooks";
import { CUISINES, cuisineLabel } from "@/lib/data/catalog";
import type { Restaurant, RestaurantInput } from "@/lib/data/types";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/site/States";
import { SmartImage } from "@/components/site/SmartImage";
import { Check, Field, ImageField, MultiImageField } from "./shared";

const blank = (): RestaurantInput => ({
  name: "",
  description: "",
  categories: [],
  address: "",
  openingHours: "",
  deliveryFee: 0,
  deliveryTime: "",
  whatsappPhone: "",
  logo: null,
  cover: null,
  menuImages: [],
  manualRating: null,
  featured: false,
  published: true,
  acceptingOrders: true,
  studentDeal: false,
  isDemo: false,
  lat: null,
  lng: null,
  sort: 0,
});

export function RestaurantsPanel() {
  const q = useRestaurants();
  const [editing, setEditing] = useState<RestaurantInput | null>(null);
  const save = useRepoMutation((r, v: RestaurantInput) => r.saveRestaurant(v), { success: "Restaurant saved" });
  const del = useRepoMutation((r, id: string) => r.deleteRestaurant(id), { success: "Restaurant deleted" });
  const dup = useRepoMutation((r, id: string) => r.duplicateRestaurant(id), { success: "Duplicated as an unpublished copy" });

  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (editing)
    return (
      <RestaurantForm
        value={editing}
        saving={save.isPending}
        onCancel={() => setEditing(null)}
        onSave={(v) => save.mutate(v, { onSuccess: () => setEditing(null) })}
      />
    );
  const list = q.data ?? [];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-semibold">Restaurants ({list.length})</h2>
        <Button onClick={() => setEditing(blank())}><Plus /> New restaurant</Button>
      </div>
      {list.length === 0 && !q.isPending && <EmptyState title="No restaurants">Create one, or restore the demo data from the Data tab.</EmptyState>}
      <ul className="space-y-3">
        {list.map((r) => (
          <li key={r.id} className="animate-page flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4">
            <SmartImage src={r.logo ?? r.cover} alt={r.name} className="h-14 w-14 shrink-0 rounded-xl" width={112} height={112} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{r.name} {r.isDemo && <span className="ml-1 rounded-full bg-secondary px-2 py-0.5 text-[11px]">Demo</span>}</p>
              <p className="text-xs text-muted-foreground">
                {r.published ? "Published" : "Unpublished"} · {r.acceptingOrders ? "Accepting orders" : "Orders paused"} · WhatsApp {normalizeWhatsAppPhone(r.whatsappPhone) ?? "INVALID"}
                {r.featured && <> · <Star className="inline h-3 w-3" /> Featured</>}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button asChild variant="outline" size="sm"><Link to="/restaurant/$id" params={{ id: r.id }}>{r.published ? <Eye /> : <EyeOff />} {r.published ? "View" : "Preview"}</Link></Button>
              <Button variant="outline" size="sm" onClick={() => setEditing({ ...r })}><Pencil /> Edit</Button>
              <Button variant="outline" size="sm" disabled={dup.isPending} onClick={() => dup.mutate(r.id)}><Copy /> Duplicate</Button>
              <Button variant="outline" size="sm" onClick={() => save.mutate({ ...r, published: !r.published })}>{r.published ? "Unpublish" : "Publish"}</Button>
              <Button variant="destructive" size="sm" onClick={() => { if (window.confirm(`Delete "${r.name}" and its whole menu? This cannot be undone.`)) del.mutate(r.id); }}><Trash2 /> Delete</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RestaurantForm({ value, saving, onSave, onCancel }: { value: RestaurantInput; saving: boolean; onSave: (v: RestaurantInput) => void; onCancel: () => void }) {
  const [v, setV] = useState<RestaurantInput>(value);
  const [custom, setCustom] = useState("");
  const set = <K extends keyof RestaurantInput>(k: K, val: RestaurantInput[K]) => setV((s) => ({ ...s, [k]: val }));
  const wa = normalizeWhatsAppPhone(v.whatsappPhone);
  const toggleCat = (id: string) => set("categories", v.categories.includes(id) ? v.categories.filter((c) => c !== id) : [...v.categories, id]);
  const extra = v.categories.filter((c) => !CUISINES.some((x) => x.id === c));
  return (
    <form
      className="animate-rise space-y-5 rounded-3xl border border-border bg-card p-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...v, deliveryFee: Number(v.deliveryFee) || 0 });
      }}
    >
      <h2 className="font-display text-2xl font-semibold">{value.id ? `Edit ${value.name}` : "New restaurant"}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Name *"><input className="field" required value={v.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="WhatsApp number *" hint={wa ? <>Orders will open <b>wa.me/{wa}</b></> : <span className="text-destructive">Not a valid number yet — customers won't be able to order. Use e.g. +216 54 328 144.</span>}>
          <input className="field" type="tel" value={v.whatsappPhone} onChange={(e) => set("whatsappPhone", e.target.value)} />
        </Field>
        <div className="md:col-span-2"><Field label="Description"><textarea className="field" rows={3} value={v.description} onChange={(e) => set("description", e.target.value)} /></Field></div>
        <Field label="Address"><input className="field" value={v.address} onChange={(e) => set("address", e.target.value)} /></Field>
        <Field label="Opening hours"><input className="field" value={v.openingHours} onChange={(e) => set("openingHours", e.target.value)} /></Field>
        <Field label="Delivery fee (TND)"><input className="field" type="number" min={0} step="0.001" value={v.deliveryFee} onChange={(e) => set("deliveryFee", e.target.value as unknown as number)} /></Field>
        <Field label="Delivery time"><input className="field" placeholder="30–45 min" value={v.deliveryTime} onChange={(e) => set("deliveryTime", e.target.value)} /></Field>
        <Field label="Manual rating (0–5)" hint="Configured by you. This is not an average of customer reviews. Leave empty for no rating.">
          <input className="field" type="number" min={0} max={5} step="0.1" value={v.manualRating ?? ""} onChange={(e) => set("manualRating", e.target.value === "" ? null : Number(e.target.value))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Latitude (optional)"><input className="field" type="number" step="any" value={v.lat ?? ""} onChange={(e) => set("lat", e.target.value === "" ? null : Number(e.target.value))} /></Field>
          <Field label="Longitude (optional)"><input className="field" type="number" step="any" value={v.lng ?? ""} onChange={(e) => set("lng", e.target.value === "" ? null : Number(e.target.value))} /></Field>
        </div>
        <ImageField label="Logo" value={v.logo} onChange={(x) => set("logo", x)} maxSize={500} round />
        <ImageField label="Cover image" value={v.cover} onChange={(x) => set("cover", x)} />
        <div className="md:col-span-2">
          <MultiImageField label="Menu photos" hint="Upload photos of the printed menu (up to 12). Customers can open them full-size. Handy when you don't want to type every dish." value={v.menuImages ?? []} onChange={(x) => set("menuImages", x)} />
        </div>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Categories</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[...CUISINES, ...extra.map((id) => ({ id, label: cuisineLabel(id) }))].map((c) => (
            <button type="button" key={c.id} aria-pressed={v.categories.includes(c.id)} onClick={() => toggleCat(c.id)}
              className={`rounded-full border px-3 py-1 text-sm font-semibold transition-all active:scale-95 ${v.categories.includes(c.id) ? "border-forest bg-forest text-forest-foreground" : "border-border bg-background"}`}>{c.label}</button>
          ))}
          <input className="field w-40 py-1.5" placeholder="Add custom…" value={custom} onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const id = custom.trim().toLowerCase().replace(/\s+/g, "-"); if (id && !v.categories.includes(id)) set("categories", [...v.categories, id]); setCustom(""); } }} />
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Check checked={v.published} onChange={(x) => set("published", x)}>Published on storefront</Check>
        <Check checked={v.acceptingOrders} onChange={(x) => set("acceptingOrders", x)}>Accepting orders</Check>
        <Check checked={v.featured} onChange={(x) => set("featured", x)}>Featured on homepage</Check>
        <Check checked={v.studentDeal} onChange={(x) => set("studentDeal", x)}>Student deal badge</Check>
        <Check checked={v.isDemo} onChange={(x) => set("isDemo", x)}>Show “Demo listing” label</Check>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save restaurant"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
