import { cookies } from "next/headers";
import { AccountMenu } from "@/components/account-menu";
import { Brand } from "@/components/brand";
import { BrandAccent } from "@/components/brand-accent";
import { InstitutionMark } from "@/components/institution-mark";
import { type NavGroup, StaffMenu, StaffPath, ThemeToggle } from "@/components/staff/staff-nav";
import { StaffSidebar } from "@/components/staff/staff-sidebar";
import { LiveIndicator, RealtimeProvider } from "@/lib/client/realtime";
import type { Brand as CollegeBrand } from "@/lib/server/branding";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import type { Viewer } from "@/lib/viewer";

/** Console shell: a flat sidebar beside one framed work area, one realtime socket. */
export async function StaffShell({
  viewer,
  tenantId,
  groups,
  brand,
  college,
  home,
  consoleLabel,
  children,
}: {
  home?: string;
  consoleLabel?: string;
  viewer: Viewer;
  tenantId: string | null;
  groups: NavGroup[];
  brand?: CollegeBrand;
  college?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <RealtimeProvider tenantId={tenantId}>
      <BrandAccent color={brand?.color} />
      <div className="flex h-dvh overflow-hidden bg-sidebar lg:py-2 lg:pr-2 print:bg-canvas print:p-0">
        <StaffSidebar
          home={home}
          consoleLabel={consoleLabel}
          viewer={viewer}
          groups={groups}
          college={college}
          brand={<Brand size={20} />}
          initiallyCollapsed={(await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed"}
        />

        {/* The frame stays fixed; only <main> scrolls. */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas lg:rounded-panel lg:border lg:border-line print:border-0">
          {/* Equal side columns keep the institution in the true centre. */}
          <header className="z-20 grid h-[var(--shell-header)] shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border-b border-line px-4 sm:px-6 print:hidden">
            <div className="flex min-w-0 items-center gap-3">
              <StaffMenu groups={groups} college={college} title={consoleLabel} />
              <StaffPath groups={groups} />
            </div>
            <InstitutionMark brand={brand} className="max-w-[40vw] lg:max-w-[28rem]" />
            <div className="col-start-3 flex items-center justify-end gap-2">
              <LiveIndicator />
              <ThemeToggle />
              <div className="lg:hidden">
                <AccountMenu viewer={viewer} compact />
              </div>
            </div>
          </header>
          <main className="mx-auto min-h-0 w-full max-w-[1600px] flex-1 overflow-y-auto overscroll-contain px-5 pb-16 pt-8 sm:px-8">{children}</main>
        </div>
      </div>
    </RealtimeProvider>
  );
}
