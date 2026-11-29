import { Brand } from "@/components/brand";
import { InstitutionMark } from "@/components/institution-mark";
import { accentStyle, usableAccent } from "@/lib/branding";
import type { Brand as CollegeBrand } from "@/lib/server/branding";

/** The brand as people will meet it: in the centre of the top bar on both themes, and on the accent's controls. */
export function BrandPreview({ brand }: { brand: CollegeBrand }) {
  const color = brand.color && usableAccent(brand.color) ? brand.color : null;
  const set = Boolean(brand.name || brand.logoURLs.length);
  return (
    <div className="grid gap-3 @4xl:grid-cols-2">
      {(["dark", "light"] as const).map((theme) => (
        // The accent goes on the element that sets the theme, or the theme's own accent would win.
        <figure key={theme} data-theme={theme} style={color ? accentStyle(color) : undefined} className="@container min-w-0 overflow-hidden rounded-surface border border-line bg-canvas text-ink">
          {/* AetherCode is never shortened: a narrow mock gives up true centring instead. */}
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-line bg-sidebar px-4 py-3.5 @md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <Brand size={16} className="gap-1.5 [&>span]:text-[12px]" />
            {set ? (
              <InstitutionMark brand={brand} size={20} className="max-w-[16rem] [&>span]:!not-sr-only [&>span]:text-[13px]" />
            ) : (
              <span className="text-center text-[12px] text-ink-subtle">No institution branding</span>
            )}
            <span aria-hidden className="size-6 justify-self-end rounded-pill bg-hover" />
          </div>
          <div className="flex flex-wrap items-center gap-3 px-4 py-5">
            <span className="rounded-pill bg-brand px-3.5 py-1.5 text-[13px] font-medium text-brand-ink">Start exam</span>
            <span className="text-[13px] font-medium text-brand">View results</span>
            <span className="rounded-pill bg-brand-soft px-2.5 py-1 text-[12px] text-brand-soft-ink">Open now</span>
            <figcaption className="ml-auto font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-subtle">{theme}</figcaption>
          </div>
        </figure>
      ))}
    </div>
  );
}
