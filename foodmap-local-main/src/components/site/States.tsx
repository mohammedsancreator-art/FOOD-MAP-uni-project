import type { ReactNode } from "react";
import { AlertTriangle, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("animate-rise flex flex-col items-center rounded-3xl border border-dashed border-border bg-card/60 px-6 py-14 text-center", className)}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
        {icon ?? <SearchX className="h-6 w-6" />}
      </div>
      <h3 className="font-display text-2xl font-semibold">{title}</h3>
      {children && <div className="mt-2 max-w-md text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const msg = error instanceof Error ? error.message : "Something went wrong while loading local data.";
  return (
    <div role="alert" className="animate-rise flex flex-col items-center rounded-3xl border border-destructive/30 bg-destructive/5 px-6 py-12 text-center">
      <AlertTriangle className="h-8 w-8 text-destructive" />
      <h3 className="mt-3 font-display text-2xl font-semibold">We couldn't load your data</h3>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{msg}</p>
      <p className="mt-1 max-w-md text-xs text-muted-foreground">
        FoodMap stores data in this browser. Private/incognito windows or blocked site storage can prevent it from working.
      </p>
      {onRetry && (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-3xl border border-border bg-card" aria-hidden>
          <div className="skeleton h-52" />
          <div className="space-y-3 p-5">
            <div className="skeleton h-5 w-2/3 rounded-full" />
            <div className="skeleton h-3 w-full rounded-full" />
            <div className="skeleton h-3 w-1/2 rounded-full" />
          </div>
        </div>
      ))}
    </>
  );
}
