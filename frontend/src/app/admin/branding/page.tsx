import type { Metadata } from "next";
import Link from "next/link";
import { card } from "@/app/admin/_dashboard/blocks";
import { BrandingEditor } from "@/components/branding/branding-editor";
import { InstitutionMark } from "@/components/institution-mark";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { type Brand as CollegeBrand, brandFor } from "@/lib/server/branding";
import { brandingSettings } from "@/lib/server/branding-settings";
import { requireAdmin } from "@/lib/server/staff";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Branding" };

const DEFAULT: CollegeBrand = { name: null, color: null, logoURLs: [] };
const header = <PageHeader title="Branding" description="The institution name, logos and accent colour for the platform and for each college." />;

/** The platform's brand and every college's, one editor at a time (ADR-0059). */
export default async function AdminBrandingPage({ searchParams }: { searchParams: Promise<{ college?: string }> }) {
  const staff = await requireAdmin();
  const { college } = await searchParams;
  const selected = staff.tenants.find((tenant) => tenant.id === college);
  const scope = selected?.id ?? "";

  let loaded;
  try {
    loaded = await Promise.all([brandingSettings(scope), brandFor(null), Promise.all(staff.tenants.map((tenant) => brandFor(tenant.id)))]);
  } catch (error) {
    return (
      <div className="animate-enter">
        {header}
        <LoadError error={error} />
      </div>
    );
  }
  const [settings, platform, colleges] = loaded;
  const entries = [
    { id: "", href: "/admin/branding", title: "Platform default", brand: platform },
    ...staff.tenants.map((tenant, index) => ({
      id: tenant.id,
      href: `/admin/branding?college=${encodeURIComponent(tenant.id)}`,
      title: tenant.display_name,
      brand: colleges[index] ?? DEFAULT,
    })),
  ];

  return (
    // Fills the work area edge to edge, like the Overview.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-1">
        <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Branding</h1>
        <p className="text-[13px] text-ink-muted">The institution name, logos and accent colour, for the platform and for each college.</p>
      </header>

      <div className="grid items-start gap-3 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <nav aria-label="Brands" className={cn(card, "flex min-w-0 flex-col overflow-hidden")}>
          <h2 className="px-5 py-4 text-[15px] font-semibold tracking-[-0.01em] text-ink">Brands</h2>
          <ul className="grid content-start gap-1 border-t border-line p-2 sm:grid-cols-2 xl:grid-cols-1">
            {entries.map((entry) => (
              <li key={entry.id || "platform"} className="min-w-0">
                <Link
                  href={entry.href}
                  scroll={false}
                  aria-current={entry.id === scope ? "page" : undefined}
                  className={cn("block rounded-control border px-3.5 py-3 transition-colors", entry.id === scope ? "border-neon/40 bg-neon/10" : "border-transparent hover:bg-hover")}
                >
                  <span className="block truncate text-[12px] text-ink-muted">{entry.title}</span>
                  {entry.brand.name || entry.brand.logoURLs.length ? (
                    <InstitutionMark brand={entry.brand} size={18} className="mt-1.5 justify-start [&>span]:!not-sr-only" />
                  ) : (
                    <span className="mt-1.5 block text-[13px] text-ink-subtle">Not set</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <BrandingEditor key={scope || "platform"} scope={scope} fallback={scope ? platform : DEFAULT} {...settings} />
      </div>
    </div>
  );
}
