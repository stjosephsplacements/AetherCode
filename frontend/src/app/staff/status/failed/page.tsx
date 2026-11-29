import type { Metadata } from "next";
import { FailedGradingScreen } from "./screen";

export const metadata: Metadata = { title: "Failed grading" };

export default function FailedGradingPage() {
  return <FailedGradingScreen basePath="/staff/status" />;
}
