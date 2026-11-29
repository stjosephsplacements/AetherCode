"use client";

import { CheckCircle, CircleDashed, CircleNotch, CodeBlock } from "@phosphor-icons/react/ssr";
import { AlertDialog } from "radix-ui";
import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { PaperItem } from "@/lib/api-types";
import { cn } from "@/lib/utils";
import { type QuestionStatus, statusLabel } from "./question-rail";

/** HackerRank's End Test: a summary of every question, then a confirmation. */
export function EndTestDialog({
  items,
  statuses,
  ending,
  onEnd,
}: {
  items: PaperItem[];
  statuses: Record<string, QuestionStatus>;
  ending: boolean;
  onEnd: () => void;
}) {
  const counts = { submitted: 0, saved: 0, empty: 0 };
  for (const item of items) {
    const kind = statuses[item.exam_item_id]?.kind ?? "empty";
    if (kind === "submitted" || kind === "judging") counts.submitted++;
    else if (kind === "saved") counts.saved++;
    else counts.empty++;
  }
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>
        <Button size="sm" variant="secondary" disabled={ending} className="border-danger/40 text-danger hover:bg-danger-soft">
          {ending && <CircleNotch className="animate-spin" />}
          End test
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-scrim fixed inset-0 z-50 animate-fade" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-[460px] -translate-x-1/2 -translate-y-1/2 animate-enter flex-col rounded-[12px] border border-line-strong bg-surface shadow-[var(--shadow-overlay)] overflow-hidden">
          <div className="px-6 pb-4 pt-5">
            <AlertDialog.Title className="text-[16px] font-semibold leading-6 tracking-[-0.01em] text-ink">End your test?</AlertDialog.Title>
            <AlertDialog.Description className="mt-1 text-[13px] leading-5 text-ink-muted">
              {counts.submitted} submitted, {counts.saved} saved but not submitted, {counts.empty} not attempted. Saved code is evaluated
              when you end, and each question keeps its best score. You can’t come back after this.
            </AlertDialog.Description>
          </div>
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-6">
            {items.map((item, index) => {
              const status = statuses[item.exam_item_id] ?? ({ kind: "empty" } as QuestionStatus);
              return (
                <li key={item.exam_item_id} className="flex items-center gap-3 rounded-control bg-canvas px-3 py-2.5">
                  <span className="w-5 text-center text-[13px] font-semibold tabular-nums text-ink-muted">{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">{item.title}</span>
                    <span
                      className={cn(
                        "block text-xs",
                        status.kind === "submitted" || (status.kind === "judging" && status.best !== null)
                          ? "text-success"
                          : status.kind === "empty"
                            ? "text-ink-subtle"
                            : "text-ink-muted",
                      )}
                    >
                      {statusLabel(status)}
                    </span>
                  </span>
                  {status.kind === "submitted" || (status.kind === "judging" && status.best !== null) ? (
                    <CheckCircle className="size-4 text-success" />
                  ) : status.kind === "empty" ? (
                    <CircleDashed className="size-4 text-ink-subtle" />
                  ) : (
                    <CodeBlock className="size-4 text-ink-muted" />
                  )}
                </li>
              );
            })}
          </ul>
          <DialogFooter className="mt-5">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary">Keep working</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button onClick={onEnd}>End test</Button>
            </AlertDialog.Action>
          </DialogFooter>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
