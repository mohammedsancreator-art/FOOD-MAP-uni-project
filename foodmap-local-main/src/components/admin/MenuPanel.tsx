import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from "lucide-react";
import { useCategories, useDishes, useRepoMutation, useRestaurants } from "@/lib/data/hooks";
import type { Dish, DishInput } from "@/lib/data/types";
import { formatMoney } from "@/lib/order";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/site/States";
import { SmartImage } from "@/components/site/SmartImage";
import { Check, Field, ImageField } from "./shared";

export function MenuPanel() {
  const rq = useRestaurants();
  const [rid, setRid] = useState("");
  useEffect(() => {
    if (!rid && rq.data?.length) setRid(rq.data[0]!.id);
    if (rid && rq.data && !rq.data.some((r) => r.id === rid)) setRid(rq.data[0]?.id ?? "");
  }, [rq.data, rid]);

  if (rq.data && rq.data.length === 0) return <EmptyState title="No restaurants yet">Create a restaurant first.</EmptyState>;
  return (
    <div className="space-y-6">
      <Field label="Restaurant">
        <select className="field max-w-sm" value={rid} onChange={(e) => setRid(e.target.value)}>
          {(rq.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </Field>
      {rid && <MenuEditor key={rid} restaurantId={rid} />}
    </div>
  );
}

function MenuEditor({ restaurantId }: { restaurantId: string }) {
  const cq = useCategories(restaurantId);
  const dq = useDishes(restaurantId);
  const [catName, setCatName] = useState("");
  const [editing, setEditing] = useState<DishInput | null>(null);
  const saveCat = useRepoMutation((r, v: { id?: string; name: string }) => r.saveCategory({ ...v, restaurantId }), { success: "Category saved" });
  const delCat = useRepoMutation((r, id: string) => r.deleteCategory(id), { success: "Category deleted" });
  const moveCat = useRepoMutation((r, a: { id: string; d: -1 | 1 }) => r.moveCategory(a.id, a.d), {});
  const saveDish = useRepoMutation((r, v: DishInput) => r.saveDish(v), { success: "Dish saved" });
  const delDish = useRepoMutation((r, id: string) => r.deleteDish(id), { success: "Dish deleted" });
  const moveDish = useRepoMutation((r, a: { id: string; d: -1 | 1 }) => r.moveDish(a.id, a.d), {});
  const cats = cq.data ?? [];
  const dishes = dq.data ?? [];

  if (editing)
    return <DishForm value={editing} cats={cats} saving={saveDish.isPending} onCancel={() => setEditing(null)} onSave={(v) => saveDish.mutate(v, { onSuccess: () => setEditing(null) })} />;

  return (
    <div className="space-y-6">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (catName.trim()) saveCat.mutate({ name: catName }, { onSuccess: () => setCatName("") }); }}>
        <input className="field max-w-xs" placeholder="New menu category (e.g. Desserts)" value={catName} onChange={(e) => setCatName(e.target.value)} aria-label="New category name" />
        <Button type="submit" variant="secondary"><Plus /> Add category</Button>
      </form>
      {cats.length === 0 && !cq.isPending && <EmptyState title="No categories">Add a category, then add dishes to it.</EmptyState>}
      {cats.map((c, ci) => (
        <section key={c.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex-1 font-display text-xl font-semibold">{c.name}</h3>
            <Button variant="ghost" size="icon-sm" aria-label="Move category up" disabled={ci === 0} onClick={() => moveCat.mutate({ id: c.id, d: -1 })}><ArrowUp /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Move category down" disabled={ci === cats.length - 1} onClick={() => moveCat.mutate({ id: c.id, d: 1 })}><ArrowDown /></Button>
            <Button variant="outline" size="sm" onClick={() => { const n = window.prompt("Rename category", c.name); if (n && n.trim()) saveCat.mutate({ id: c.id, name: n }); }}><Pencil /> Rename</Button>
            <Button variant="outline" size="sm" onClick={() => setEditing({ restaurantId, categoryId: c.id, name: "", description: "", image: null, price: 0, available: true, variants: [], badge: null })}><Plus /> Add dish</Button>
            <Button variant="destructive" size="sm" onClick={() => { if (window.confirm(`Delete "${c.name}" and all its dishes?`)) delCat.mutate(c.id); }}><Trash2 /></Button>
          </div>
          <ul className="mt-3 divide-y divide-border">
            {dishes.filter((d) => d.categoryId === c.id).map((d, di, arr) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <SmartImage src={d.image} alt={d.name} className="h-12 w-12 shrink-0 rounded-lg" width={96} height={96} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{d.name} {!d.available && <span className="ml-1 rounded-full bg-warning px-2 py-0.5 text-[11px] text-warning-foreground">Unavailable</span>}</p>
                  <p className="text-xs text-muted-foreground">{formatMoney(d.price)}{d.variants.length ? ` · ${d.variants.length} variants` : ""}</p>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="Move dish up" disabled={di === 0} onClick={() => moveDish.mutate({ id: d.id, d: -1 })}><ArrowUp /></Button>
                <Button variant="ghost" size="icon-sm" aria-label="Move dish down" disabled={di === arr.length - 1} onClick={() => moveDish.mutate({ id: d.id, d: 1 })}><ArrowDown /></Button>
                <Button variant="outline" size="sm" onClick={() => setEditing({ ...(d as Dish) })}><Pencil /> Edit</Button>
                <Button variant="destructive" size="sm" onClick={() => { if (window.confirm(`Delete "${d.name}"?`)) delDish.mutate(d.id); }}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function DishForm({ value, cats, saving, onSave, onCancel }: { value: DishInput; cats: { id: string; name: string }[]; saving: boolean; onSave: (v: DishInput) => void; onCancel: () => void }) {
  const [v, setV] = useState<DishInput>(value);
  const set = <K extends keyof DishInput>(k: K, val: DishInput[K]) => setV((s) => ({ ...s, [k]: val }));
  const setVariant = (i: number, patch: Partial<{ name: string; price: number }>) => set("variants", v.variants.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  return (
    <form className="animate-rise space-y-4 rounded-3xl border border-border bg-card p-6" onSubmit={(e) => { e.preventDefault(); onSave({ ...v, price: Number(v.price) || 0, variants: v.variants.map((x) => ({ ...x, price: Number(x.price) || 0 })) }); }}>
      <h3 className="font-display text-2xl font-semibold">{value.id ? "Edit dish" : "New dish"}</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Name *"><input className="field" required value={v.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Category"><select className="field" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <div className="md:col-span-2"><Field label="Description"><textarea className="field" rows={2} value={v.description} onChange={(e) => set("description", e.target.value)} /></Field></div>
        <Field label="Price (TND) *"><input className="field" type="number" min={0} step="0.001" required value={v.price} onChange={(e) => set("price", e.target.value as unknown as number)} /></Field>
        <Field label="Badge (optional)"><input className="field" placeholder="Popular" value={v.badge ?? ""} onChange={(e) => set("badge", e.target.value.trim() ? e.target.value : null)} /></Field>
        <ImageField label="Dish image" value={v.image} onChange={(x) => set("image", x)} maxSize={900} />
        <div className="self-end"><Check checked={v.available} onChange={(x) => set("available", x)}>Available to order</Check></div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Variants (optional) — each variant's price replaces the base price</legend>
        {v.variants.map((x, i) => (
          <div key={x.id} className="flex gap-2">
            <input className="field" aria-label="Variant name" placeholder="Large" value={x.name} onChange={(e) => setVariant(i, { name: e.target.value })} />
            <input className="field w-32" aria-label="Variant price" type="number" min={0} step="0.001" value={x.price} onChange={(e) => setVariant(i, { price: e.target.value as unknown as number })} />
            <Button type="button" variant="ghost" size="icon" aria-label="Remove variant" onClick={() => set("variants", v.variants.filter((_, n) => n !== i))}><X /></Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => set("variants", [...v.variants, { id: crypto.randomUUID(), name: "", price: Number(v.price) || 0 }])}><Plus /> Add variant</Button>
      </fieldset>
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save dish"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
