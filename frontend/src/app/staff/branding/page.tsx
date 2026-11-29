import type { Metadata } from "next";
import { BrandingEditor } from "@/components/branding/branding-editor";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { brandFor } from "@/lib/server/branding";
import { brandingSettings } from "@/lib/server/branding-settings";
import { requireCollege } from "@/lib/server/staff";

export const metadata: Metadata = { title: "Branding" };

const header = <PageHeader title="Branding" description="Your college's name, logos and accent colour, as its staff and students see them." />;

export default async function BrandingPage() {
  const { tenantId } = await requireCollege();
  let loaded;
  try {
    loaded = await Promise.all([brandingSettings(tenantId), brandFor(null)]);
  } catch (error) {
    return (
      <div className="animate-enter">
        {header}
        <LoadError error={error} />
      </div>
    );
  }
  const [settings, platform] = loaded;
  return (
    // Edge to edge, like the admin pages; each card is as tall as what it holds.
    <div className="animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-1">
        <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Branding</h1>
        <p className="text-[13px] text-ink-muted">Your college&apos;s name, logos and accent colour, as its staff and students see them.</p>
      </header>
      {/* Keyed by college, so switching colleges starts the fields afresh. */}
      <BrandingEditor key={tenantId} scope={tenantId} fallback={platform} {...settings} />
    </div>
  );
}
