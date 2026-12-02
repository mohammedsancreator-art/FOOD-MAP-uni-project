import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Lock, LogOut } from "lucide-react";
import { adminAuth, useIsAdmin } from "@/lib/auth/admin-auth";
import { Button } from "@/components/ui/button";
import { RestaurantsPanel } from "@/components/admin/RestaurantsPanel";
import { MenuPanel } from "@/components/admin/MenuPanel";
import { FeedbackPanel, OrdersPanel } from "@/components/admin/OrdersFeedbackPanels";
import { DataPanel } from "@/components/admin/DataPanel";
import { cn } from "@/lib/utils";
import { useRepoMode } from "@/lib/data/hooks";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — FoodMap" }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

const TABS = [
  { id: "restaurants", label: "Restaurants", C: RestaurantsPanel },
  { id: "menu", label: "Menus", C: MenuPanel },
  { id: "orders", label: "Orders", C: OrdersPanel },
  { id: "feedback", label: "Feedback", C: FeedbackPanel },
  { id: "data", label: "Data & homepage", C: DataPanel },
] as const;

function AdminPage() {
  const isAdmin = useIsAdmin();
  const mode = useRepoMode().data;
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("restaurants");
  if (!isAdmin) return <Login />;
  const Active = TABS.find((t) => t.id === tab)!.C;
  return (
    <div className="animate-page mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Admin dashboard</h1>
        <Button variant="outline" size="sm" onClick={() => adminAuth.signOut()}><LogOut /> Lock</Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{mode === "remote" ? "Changes are saved online and visible to every visitor within a few seconds." : "Local mode: changes are saved in this browser only (no online backend detected)."}</p>
      <div role="tablist" aria-label="Admin sections" className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cn("shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-all active:scale-95", tab === t.id ? "border-forest bg-forest text-forest-foreground" : "border-border bg-card hover:border-primary/50")}>
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" key={tab} className="animate-page mt-6"><Active /></div>
    </div>
  );
}

function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const mode = useRepoMode().data;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      setErr(!(await adminAuth.signIn(pw)));
    } catch (x) {
      setMsg(x instanceof Error ? x.message : "Could not log in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <form onSubmit={submit} className="animate-rise space-y-4 rounded-3xl border border-border bg-card p-6 shadow-soft">
        <Lock className="h-8 w-8 text-primary" />
        <h1 className="font-display text-2xl font-semibold">Admin access</h1>
        <label className="block text-sm font-semibold">
          Password
          <input className="field mt-1" type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(false); }} aria-invalid={err} />
          {err && <span role="alert" className="text-xs text-destructive">Wrong password.</span>}
          {msg && <span role="alert" className="text-xs text-destructive">{msg}</span>}
        </label>
        <Button type="submit" className="w-full" disabled={busy || !pw}>Unlock</Button>
        {mode === "local" && <p className="text-xs text-muted-foreground">Local mode (no online backend): the password is checked in the browser and data stays in this browser.</p>}
      </form>
    </div>
  );
}
