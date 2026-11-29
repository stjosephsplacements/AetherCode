"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel, DialogContent, DialogTrigger, dialogFooter } from "@/components/ui/dialog";
import { AssignForm } from "./assign-form";

/** Adds batches or departments to a published exam. It stays open, showing what was assigned. */
export function AssignDialog(props: ComponentProps<typeof AssignForm>) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="sm">
          Assign batches
        </Button>
      </DialogTrigger>
      <DialogContent title="Assign batches" description="Students in an assigned batch see the exam on their dashboard." className="w-[min(94vw,760px)]">
        <div className="relative min-h-0 overflow-y-auto p-6 pt-4">
          <AssignForm {...props} modal={{ cancel: <DialogCancel>Close</DialogCancel>, footerClassName: dialogFooter }} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
