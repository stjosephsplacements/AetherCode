import { cookies } from "next/headers";
import { CollegePicker } from "@/components/staff/college-picker";
import { staffNavGroups } from "@/components/staff/staff-nav-groups";
import { type NavGroup } from "@/components/staff/staff-nav";
import { StaffShell } from "@/components/staff/staff-shell";
import { collegeHref } from "@/lib/links";
import { brandFor } from "@/lib/server/branding";
import { TENANT_COOKIE, requireAdmin } from "@/lib/server/staff";

/** The admin console: platform administrators only, across every college. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireAdmin();
  // Home first, then what the platform is made of, then how it is running.
  const groups: NavGroup[] = [
    {
      label: "Home",
      items: [
        { href: "/admin", label: "Overview", icon: "home" },
        { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard" },
        { href: "/admin/get-started", label: "Get started", icon: "start" },
        { href: "/admin/explore", label: "Explore", icon: "explore" },
      ],
    },
    {
      label: "Manage",
      items: [
        { href: "/admin/colleges", label: "Colleges", icon: "organisation" },
        { href: "/admin/branding", label: "Branding", icon: "branding" },
        {
          href: "/admin/placement",
          label: "Placement",
          icon: "placements",
          children: [
            { href: "/admin/placement/departments", label: "Organisation", icon: "departments" },
            { href: "/admin/placement/officers", label: "Officers", icon: "officers" },
          ],
        },
        {
          href: "/admin/admins",
          label: "Administrators",
          icon: "accounts",
          children: [{ href: "/admin/permissions", label: "Permissions", icon: "roles" }],
        },
      ],
    },
    {
      label: "Operate",
      items: [
        { href: "/admin/incidents", label: "Incidents", icon: "incidents" },
        { href: "/admin/analytics", label: "Analytics", icon: "analytics" },
        { href: "/admin/status", label: "System status", icon: "status" },
        { href: "/admin/audit", label: "Audit log", icon: "audit" },
      ],
    },
  ];
  // The college workspace: the same pages a college administrator sees, for the college opened last.
  const picked = (await cookies()).get(TENANT_COOKIE)?.value;
  const selected = staff.tenants.find((tenant) => tenant.id === picked);
  if (selected) {
    groups.push(...staffNavGroups({ canManageAccounts: true, link: (path) => collegeHref(path, selected.id), prefix: "College" }));
  }
  const realtimeTenant = staff.tenantId ?? staff.tenants[0]?.id ?? null;
  return (
    <StaffShell
      viewer={staff.viewer}
      tenantId={realtimeTenant}
      groups={groups}
      home="/admin"
      consoleLabel="Admin console"
      brand={await brandFor(null)}
      college={<CollegePicker colleges={staff.tenants.map((tenant) => ({ id: tenant.id, name: tenant.display_name }))} selected={selected?.id ?? ""} />}
    >
      {children}
    </StaffShell>
  );
}
