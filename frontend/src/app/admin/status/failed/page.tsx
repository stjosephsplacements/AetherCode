import type { Metadata } from "next";
import { FailedGradingScreen } from "@/app/staff/status/failed/screen";

export const metadata: Metadata = { title: "Failed grading" };

export default function AdminFailedGradingPage() {
  return <FailedGradingScreen basePath="/admin/status" />;
}
