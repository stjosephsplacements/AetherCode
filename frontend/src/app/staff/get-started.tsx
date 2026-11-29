"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Checklist, type ChecklistStep } from "./checklist";

/** Opens on the dashboard until the basics exist, or until the admin dismisses it. */
export function GetStarted({ steps, userId }: { steps: ChecklistStep[]; userId: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const key = `ac-setup-dismissed:${userId}`;
  const incomplete = steps.some((step) => !step.done);
  useEffect(() => {
    if (!incomplete || pathname !== "/staff" || localStorage.getItem(key)) return;
    const timer = setTimeout(() => setOpen(true), 0);
    return () => clearTimeout(timer);
  }, [incomplete, pathname, key]);
  const dismiss = (forever: boolean) => {
    if (forever) localStorage.setItem(key, "1");
    setOpen(false);
  };
  const doneCount = steps.filter((step) => step.done).length;
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : dismiss(false))}>
      <DialogContent title="Get started" description={`${doneCount} of ${steps.length} done. Each step unlocks the next.`}>
        <div className="overflow-y-auto px-6 py-5">
          <Checklist steps={steps} onNavigate={() => setOpen(false)} />
          <Link href="/staff/help" onClick={() => setOpen(false)} className="mt-4 inline-block text-[13px] text-brand hover:underline">
            How the platform works
          </Link>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => dismiss(true)}>
            Don&apos;t show again
          </Button>
          <DialogClose asChild>
            <Button>Later</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
