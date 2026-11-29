import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { collegesFor, requireStaff } from "@/lib/server/staff";
import { AuditScreen } from "./screen";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const staff = await requireStaff();
  if (!staff.canManageAccounts) redirect("/staff");
  const { before } = await searchParams;
  return <AuditScreen staff={staff} colleges={collegesFor(staff)} before={before} />;
}
