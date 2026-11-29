import type { Metadata } from "next";
import Link from "next/link";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { fieldStyles } from "@/components/ui/dialog";
import { listPublishedPolicyVersions } from "@/lib/server/proctor-policies";
import { requireCollege } from "@/lib/server/staff";
import { cn } from "@/lib/utils";
import { SetupSteps } from "../setup-steps";
import { NewExamForm } from "./new-exam-form";

export const metadata: Metadata = { title: "New exam" };

export default async function NewExamPage() {
  const { tenantId } = await requireCollege();
  const renderedAt = new Date().getTime();
  let policies: Awaited<ReturnType<typeof listPublishedPolicyVersions>>;
  try {
    policies = await listPublishedPolicyVersions(tenantId);
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="New exam" />
        <LoadError error={error} />
      </div>
    );
  }
  return (
    <div className={cn("animate-enter -mt-4 flex flex-col gap-3 sm:-mx-4", fieldStyles)}>
      <header>
        <Link href="/staff/exams" className="text-[12.5px] font-medium text-ink-muted transition-colors hover:text-ink">
          Exams
        </Link>
        <h1 className="mt-0.5 text-[22px] font-semibold tracking-[-0.025em] text-ink">New exam</h1>
        <p className="text-[13px] text-ink-muted">Four short steps. Nothing reaches students until you publish and assign it.</p>
      </header>
      <SetupSteps current="details" />
      <NewExamForm policies={policies} renderedAt={renderedAt} />
    </div>
  );
}
