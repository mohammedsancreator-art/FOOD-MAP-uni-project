import { useRef, useState, type ReactNode } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { fileToDataUrl } from "@/lib/images";
import { SmartImage } from "@/components/site/SmartImage";
import { Button } from "@/components/ui/button";

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <div className="mt-1 font-normal">{children}</div>
      {hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
      <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

export function ImageField({ label, value, onChange, maxSize = 1400, round }: { label: string; value: string | null; onChange: (v: string | null) => void; maxSize?: number; round?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="text-sm font-semibold">
      {label}
      <div className="mt-1 flex items-center gap-3 font-normal">
        <SmartImage src={value} alt={label} className={round ? "h-16 w-16 rounded-full" : "h-16 w-24 rounded-xl"} width={200} height={200} />
        <input
          ref={ref}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            setBusy(true);
            try {
              onChange(await fileToDataUrl(f, maxSize));
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Could not read that image.");
            } finally {
              setBusy(false);
            }
          }}
        />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => ref.current?.click()}>
          <ImagePlus /> {busy ? "Processing…" : value ? "Replace" : "Upload"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            <Trash2 /> Remove
          </Button>
        )}
      </div>
    </div>
  );
}

export function MultiImageField({ label, hint, value, onChange, max = 12 }: { label: string; hint?: ReactNode; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="text-sm font-semibold">
      {label}
      <div className="mt-2 flex flex-wrap items-start gap-3 font-normal">
        {value.map((src, i) => (
          <div key={`${i}-${src.slice(-24)}`} className="relative">
            <SmartImage src={src} alt={`${label} ${i + 1}`} className="h-24 w-20 rounded-xl" width={160} height={192} />
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}
              className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-destructive text-white shadow"><Trash2 className="h-3 w-3" /></button>
          </div>
        ))}
        <input ref={ref} type="file" accept="image/*" multiple className="sr-only"
          onChange={async (e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (!files.length) return;
            setBusy(true);
            try {
              const out: string[] = [];
              for (const f of files.slice(0, Math.max(0, max - value.length))) out.push(await fileToDataUrl(f, 1800, 0.8));
              onChange([...value, ...out]);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Could not read that image.");
            } finally {
              setBusy(false);
            }
          }} />
        {value.length < max && (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => ref.current?.click()}>
            <ImagePlus /> {busy ? "Processing…" : "Add photos"}
          </Button>
        )}
      </div>
      {hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}
    </div>
  );
}
