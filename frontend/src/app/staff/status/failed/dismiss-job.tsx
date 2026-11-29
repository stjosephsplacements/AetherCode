"use client";

import { useState } from "react";
import { ActionForm, Field, TextArea } from "@/components/staff/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger, modalForm } from "@/components/ui/dialog";
import { dismissFailedJob } from "./actions";

/** Closes a failure without retrying it; the reason is required. */
export function DismissJob({ jobId }: { jobId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost">Dismiss</Button>
      </DialogTrigger>
      <DialogContent title="Dismiss this failure" description="It leaves the list and is not retried.">
        <div className="min-h-0 overflow-y-auto p-6 pt-4">
          <ActionForm action={dismissFailedJob} submitLabel="Dismiss" onSuccess={() => setOpen(false)} {...modalForm}>
            <input type="hidden" name="job_id" value={jobId} />
            <Field label="Reason" htmlFor={`reason-${jobId}`}>
              <TextArea id={`reason-${jobId}`} name="reason" required maxLength={500} placeholder="Why dismiss it?" className="min-h-20" />
            </Field>
          </ActionForm>
        </div>
      </DialogContent>
    </Dialog>
  );
}
