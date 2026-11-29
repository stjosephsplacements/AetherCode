import type { Brand } from "@/lib/server/branding";
import { cn } from "@/lib/utils";

/**
 * The college's or operator's logos and name, for the centre of a top bar
 * (ADR-0098). Nothing when none is set. On a phone the logos stand alone.
 */
export function InstitutionMark({ brand, size = 24, className }: { brand: Brand | null | undefined; size?: number; className?: string }) {
  if (!brand || (!brand.name && brand.logoURLs.length === 0)) return null;
  return (
    <span className={cn("flex min-w-0 items-center justify-center gap-2.5", className)}>
      {brand.logoURLs.map((url) => (
        // An operator's own file: a plain img, no optimiser. The name carries the label unless there is none.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={url} src={url} alt={brand.name ? "" : "Institution logo"} className="block w-auto shrink-0 object-contain" style={{ height: size, maxWidth: size * 3 }} />
      ))}
      {brand.name && <span className={cn("min-w-0 truncate text-[15px] font-semibold leading-tight tracking-[-0.01em] text-ink", brand.logoURLs.length > 0 && "max-sm:sr-only")}>{brand.name}</span>}
    </span>
  );
}
