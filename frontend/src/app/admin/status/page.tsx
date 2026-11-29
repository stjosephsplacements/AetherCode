import type { Metadata } from "next";
import { StatusScreen } from "@/app/staff/status/screen";

export const metadata: Metadata = { title: "System status" };

export default function AdminStatusPage() {
  return <StatusScreen basePath="/admin/status" />;
}
