import type { ComponentProps } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AssignForm } from "./assign-form";
import { Block } from "./exam-blocks";

/** Step four: a published exam reaches nobody until it is assigned. */
export function StudentsStep({ assigned, children, ...props }: ComponentProps<typeof AssignForm> & { assigned: boolean; children?: React.ReactNode }) {
  return (
    <>
      <Block title="Who writes this exam?" note="Published. Tick the batches or departments that should see it on their dashboard. Students who join them later get it too.">
        <div className="border-t border-line px-6 py-5">
          <AssignForm {...props} />
        </div>
      </Block>
      {children}
      <div className="flex flex-wrap justify-end gap-2">
        {assigned ? (
          <>
            <Button asChild variant="secondary" className="!rounded-[8px]">
              <Link href={`/staff/exams/${props.examId}`}>Open the exam</Link>
            </Button>
            <Button asChild className="!rounded-[8px]">
              <Link href="/staff/exams">Done</Link>
            </Button>
          </>
        ) : (
          <Button asChild variant="secondary" className="!rounded-[8px]">
            <Link href="/staff/exams">Assign later</Link>
          </Button>
        )}
      </div>
    </>
  );
}
