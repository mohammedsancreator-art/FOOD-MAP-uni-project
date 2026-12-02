import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { resolveImage } from "@/lib/images";
import { cn } from "@/lib/utils";

interface Props {
  src: string | null | undefined;
  alt: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  width?: number;
  height?: number;
}

/** Image with a fade-in on load and a graceful placeholder when missing or broken. */
export function SmartImage({ src, alt, className, imgClassName, eager, width = 1024, height = 768 }: Props) {
  const url = resolveImage(src);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const showFallback = !url || failed;
  return (
    <div className={cn("relative overflow-hidden bg-secondary", className)}>
      {!showFallback && (
        <img
          src={url}
          alt={alt}
          width={width}
          height={height}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            "h-full w-full object-cover transition-[opacity,transform,filter] duration-700",
            loaded ? "opacity-100 blur-0" : "opacity-0 blur-md",
            imgClassName,
          )}
        />
      )}
      {showFallback && (
        <div className="flex h-full w-full items-center justify-center bg-card-gradient text-muted-foreground" role="img" aria-label={alt}>
          <UtensilsCrossed className="h-8 w-8 opacity-50" strokeWidth={1.5} />
        </div>
      )}
      {!showFallback && !loaded && <div className="skeleton absolute inset-0" aria-hidden />}
    </div>
  );
}
