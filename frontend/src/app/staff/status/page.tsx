import type { Metadata } from "next";
import { StatusScreen } from "./screen";

export const metadata: Metadata = { title: "System status" };

export default function StatusPage() {
  return <StatusScreen basePath="/staff/status" />;
}
