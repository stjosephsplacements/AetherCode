"use client";

import Link from "next/link";
import { Markdown } from "@/components/markdown";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Dialog, DialogCancel, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { type Language, nameOf } from "@/lib/languages";
import { cn } from "@/lib/utils";
import { deleteDraftVersion } from "./actions";
import type { QuestionRow } from "./question-board";

const DIFFICULTY_TONE = { easy: "success", medium: "warning", hard: "danger" } as const;

/** A question at a glance, from the list: its statement and facts, without leaving the page. */
export function QuestionPeek({ row, languages, className, children }: { row: QuestionRow; languages: Language[]; className?: string; children: React.ReactNode }) {
  const facts: [string, string][] = [
    ...(row.categoryName ? ([["Category", row.categoryName]] as [string, string][]) : []),
    ...(row.kind === "mcq"
      ? ([["Type", "Multiple choice"], ["Options", String(row.options)]] as [string, string][])
      : ([
          ["Type", "Coding"],
          ["Languages", row.languages.map((key) => nameOf(languages, key)).join(", ") || "none"],
          ["Tests", `${row.sample} sample, ${row.hidden} hidden`],
          ["Limits", `${row.timeMs / 1000} s, ${row.memoryMb} MB`],
        ] as [string, string][])),
  ];
  return (
    <Dialog>
      <DialogTrigger className={cn("text-left", className)}>{children}</DialogTrigger>
      <DialogContent title={row.title} description={`${row.slug}, version ${row.versionNumber}`} className="w-[min(94vw,760px)]">
        <div className="relative min-h-0 space-y-4 overflow-y-auto p-6 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={DIFFICULTY_TONE[row.difficulty]} className="capitalize">{row.difficulty}</Badge>
            {row.status !== "published" && <Badge>{row.inReview ? "In review" : "Draft"}</Badge>}
            {row.audience === "practice" && <Badge tone="brand">Practice</Badge>}
            {row.kind === "coding" && row.status === "draft" && row.sample + row.hidden === 0 && <Badge tone="warning">No tests</Badge>}
            {row.tags.map((entry) => (
              <span key={entry} className="rounded-pill bg-hover px-2.5 py-0.5 text-[12.5px] text-ink-muted">
                {entry}
              </span>
            ))}
          </div>
          <dl className="flex flex-wrap gap-px overflow-hidden rounded-[8px] border border-line bg-line">
            {facts.map(([term, value]) => (
              <div key={term} className="flex-1 basis-40 bg-surface px-4 py-2.5">
                <dt className="text-[12px] text-ink-subtle">{term}</dt>
                <dd className="mt-0.5 text-[13.5px] font-medium text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="relative max-h-72 overflow-y-auto rounded-[8px] border border-line bg-canvas p-5">
            <Markdown>{row.prompt}</Markdown>
          </div>
        </div>
        <DialogFooter>
          {row.status === "draft" ? (
            <ConfirmDelete
              label="Delete draft"
              title={`Delete ${row.title}?`}
              description="Only this draft goes. A question that was published before cannot be deleted, exams may pin it."
              onConfirm={(reason) => deleteDraftVersion(row.versionId, reason)}
            />
          ) : (
            <DialogCancel>Close</DialogCancel>
          )}
          <Button asChild>
            <Link href={`/staff/questions/${row.versionId}`}>
              {row.status === "published" ? "Open question" : row.kind === "coding" ? "Continue to verify" : "Continue"}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
