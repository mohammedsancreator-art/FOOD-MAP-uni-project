import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, RotateCcw, Upload } from "lucide-react";
import { FM, useRepoMode, useRepoMutation, useSettings } from "@/lib/data/hooks";
import { getRepository } from "@/lib/data";
import { parseBackup } from "@/lib/data/validation";
import { DEFAULT_SETTINGS } from "@/lib/data/catalog";
import type { HomepageSections, Settings } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Check, Field } from "./shared";

const SECTION_LABELS: Record<keyof HomepageSections, string> = {
  featured: "Featured restaurants",
  map: "Map",
  allRestaurants: "All restaurants + filters",
  howItWorks: "How ordering works",
  siteRating: "Website rating",
};

export function DataPanel() {
  const qc = useQueryClient();
  const remote = useRepoMode().data === "remote";
  const sq = useSettings();
  const [s, setS] = useState<Settings>(DEFAULT_SETTINGS);
  useEffect(() => { if (sq.data) setS(sq.data); }, [sq.data]);
  const save = useRepoMutation((r, v: Settings) => r.saveSettings(v), { success: "Homepage settings saved" });
  const reset = useRepoMutation((r, _: void) => r.resetToDemo(), { success: "Demo data restored" });
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function exportJson() {
    try {
      const data = await getRepository().exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `foodmap-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast.success("Backup downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
  }

  async function importJson(f: File) {
    setBusy(true);
    try {
      const backup = parseBackup(JSON.parse(await f.text()));
      if (!window.confirm(`Import ${backup.restaurants.length} restaurants, ${backup.dishes.length} dishes? This REPLACES all current restaurants and menus.`)) return;
      await getRepository().importAll(backup);
      await qc.invalidateQueries({ queryKey: [FM] });
      toast.success("Backup imported");
    } catch (e) {
      toast.error(e instanceof SyntaxError ? "That file is not valid JSON." : e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-border bg-secondary/50 p-5 text-sm">
        <h2 className="font-display text-xl font-semibold">Where is my data?</h2>
        {remote ? (
          <p className="mt-1">Restaurants, menus, photos, orders and ratings are stored <b>online</b> (Netlify) and shared with every visitor. Export a JSON backup now and then to keep a copy.</p>
        ) : (
          <p className="mt-1">Everything is stored in <b>this browser</b> (IndexedDB). It is not shared with other visitors or computers, and clearing site data erases it. Use the backup below to transfer it.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Backup</h2>
        <div className="flex flex-wrap gap-2">
          <Button onClick={exportJson}><Download /> Export JSON</Button>
          <input ref={file} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importJson(f); }} />
          <Button variant="outline" disabled={busy} onClick={() => file.current?.click()}><Upload /> {busy ? "Importing…" : "Import JSON"}</Button>
          <Button variant="destructive" onClick={() => { if (window.confirm("Delete ALL restaurants and menus and restore the 6 demo restaurants?")) reset.mutate(); }}><RotateCcw /> Reset to demo data</Button>
        </div>
      </section>

      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(s); }}>
        <h2 className="font-display text-xl font-semibold">Homepage</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Site name"><input className="field" value={s.siteName} onChange={(e) => setS({ ...s, siteName: e.target.value })} /></Field>
          <Field label="Announcement banner (optional)"><input className="field" value={s.announcement} onChange={(e) => setS({ ...s, announcement: e.target.value })} /></Field>
          <Field label="Hero title" hint="Press Enter for a new line."><textarea className="field" rows={3} value={s.heroTitle} onChange={(e) => setS({ ...s, heroTitle: e.target.value })} /></Field>
          <Field label="Hero subtitle"><input className="field" value={s.heroSubtitle} onChange={(e) => setS({ ...s, heroSubtitle: e.target.value })} /></Field>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {(Object.keys(SECTION_LABELS) as (keyof HomepageSections)[]).map((k) => (
            <Check key={k} checked={s.sections[k]} onChange={(v) => setS({ ...s, sections: { ...s.sections, [k]: v } })}>{SECTION_LABELS[k]}</Check>
          ))}
        </div>
        <Button type="submit" disabled={save.isPending}>Save homepage settings</Button>
      </form>
    </div>
  );
}
