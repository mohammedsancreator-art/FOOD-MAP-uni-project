import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useFeedback, useOrders, useRepoMutation } from "@/lib/data/hooks";
import type { OrderStatus } from "@/lib/data/types";
import { formatMoney } from "@/lib/order";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/site/States";
import { Stars } from "@/components/site/Stars";

const STATUS: Record<OrderStatus, string> = {
  awaiting_customer_send: "Opened in WhatsApp (not confirmed sent)",
  confirmed_by_phone: "Confirmed by phone",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function OrdersPanel() {
  const q = useOrders();
  const setStatus = useRepoMutation((r, a: { id: string; s: OrderStatus }) => r.setOrderStatus(a.id, a.s), {});
  const del = useRepoMutation((r, id: string) => r.deleteOrder(id), { success: "Order deleted" });
  const [open, setOpen] = useState<string | null>(null);
  const list = q.data ?? [];
  return (
    <div className="space-y-4">
      <h2 className="font-display text-2xl font-semibold">Orders ({list.length})</h2>
      <p className="text-sm text-muted-foreground">
        These are records created when a customer opened WhatsApp from this browser. They do not prove the customer pressed Send — the restaurant confirms by phone. Orders from other devices are not visible here.
      </p>
      {list.length === 0 && !q.isPending && <EmptyState title="No orders yet">Orders appear here after someone checks out in this browser.</EmptyState>}
      {list.map((o) => (
        <article key={o.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <p className="font-semibold">{o.reference} · {o.restaurantName}</p>
              <p className="text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleString()} · {o.customerName} · {o.customerPhone} · {formatMoney(o.total, o.currency)}</p>
            </div>
            <select className="field w-auto py-1.5 text-sm" value={o.status} aria-label="Order status" onChange={(e) => setStatus.mutate({ id: o.id, s: e.target.value as OrderStatus })}>
              {Object.entries(STATUS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
            <Button variant="outline" size="sm" onClick={() => setOpen(open === o.id ? null : o.id)}>{open === o.id ? "Hide" : "Message"}</Button>
            <Button variant="destructive" size="sm" aria-label="Delete order" onClick={() => { if (window.confirm("Delete this order record?")) del.mutate(o.id); }}><Trash2 /></Button>
          </div>
          {open === o.id && <pre className="animate-page mt-3 whitespace-pre-wrap rounded-xl bg-muted p-3 text-xs">{o.message}</pre>}
        </article>
      ))}
    </div>
  );
}

export function FeedbackPanel() {
  const q = useFeedback();
  const del = useRepoMutation((r, id: string) => r.deleteFeedback(id), { success: "Feedback removed" });
  const list = q.data ?? [];
  const avg = list.length ? list.reduce((s, f) => s + f.rating, 0) / list.length : 0;
  return (
    <div className="space-y-4">
      <h2 className="font-display text-2xl font-semibold">Website feedback ({list.length})</h2>
      {list.length > 0 && <p className="flex items-center gap-2 text-sm">Average <b>{avg.toFixed(2)}</b> <Stars value={avg} /></p>}
      <p className="text-sm text-muted-foreground">Saved in this browser only. Remove test or inappropriate entries below.</p>
      {list.length === 0 && !q.isPending && <EmptyState title="No feedback yet">Visitors can rate the site from the homepage.</EmptyState>}
      {list.map((f) => (
        <div key={f.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex-1">
            <Stars value={f.rating} />
            {f.comment && <p className="mt-1 text-sm">{f.comment}</p>}
            <p className="text-xs text-muted-foreground">{new Date(f.createdAt).toLocaleString()}</p>
          </div>
          <Button variant="destructive" size="sm" aria-label="Delete feedback" onClick={() => del.mutate(f.id)}><Trash2 /></Button>
        </div>
      ))}
    </div>
  );
}
