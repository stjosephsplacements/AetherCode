"use client";

import { useState } from "react";
import { ActionForm, type ActionState } from "@/components/staff/form";
import { Dialog, DialogContent, DialogTrigger, modalForm } from "@/components/ui/dialog";

/** A short form of this page, kept out of the way until asked for. It closes once saved. */
export function FormDialog({
  trigger,
  title,
  description,
  action,
  submitLabel,
  children,
}: {
  trigger: React.ReactNode;
  title: string;
  description: string;
  action: (previous: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description} className="w-[min(94vw,560px)]">
        <div className="min-h-0 overflow-y-auto p-6 pt-4">
          <ActionForm action={action} submitLabel={submitLabel} onSuccess={() => setOpen(false)} {...modalForm}>
            {children}
          </ActionForm>
        </div>
      </DialogContent>
    </Dialog>
  );
}
