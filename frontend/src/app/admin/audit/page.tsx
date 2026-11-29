import type { Metadata } from "next";
import { AuditScreen } from "@/app/staff/audit/screen";
import { requireAdmin } from "@/lib/server/staff";

export const metadata: Metadata = { title: "Audit log" };

/** Platform-wide staff audit: every college, newest first. */
export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const staff = await requireAdmin();
  const { before } = await searchParams;
  const colleges = staff.tenants.map((tenant) => ({ id: tenant.id, name: tenant.display_name }));
  return <AuditScreen staff={staff} colleges={colleges} platform before={before} />;
}
