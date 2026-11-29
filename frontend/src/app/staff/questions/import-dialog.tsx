"use client";

import { UploadSimple } from "@phosphor-icons/react/ssr";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ImportQuestionForm } from "./import-form";
import { IntakeImportForm } from "./intake-import-form";
import type { IntakeTopicOption } from "./actions";

const SOURCES = [
  { key: "intake", label: "Intake topic" },
  { key: "file", label: "Exported file" },
] as const;

/** Import without leaving the list, from one source at a time. */
export function ImportDialog({ intakeTopics = [] }: { intakeTopics?: IntakeTopicOption[] }) {
  const [source, setSource] = useState<(typeof SOURCES)[number]["key"]>("intake");
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <UploadSimple />
          Import
        </Button>
      </DialogTrigger>
      <DialogContent title="Import questions" description="Each question arrives as a draft. Its model solution must pass every test before you publish it.">
        <div className="relative min-h-0 overflow-y-auto p-6 pt-4">
          <div role="group" aria-label="Import from" className="mb-4 grid grid-cols-2 rounded-[8px] border border-line bg-canvas p-0.5">
            {SOURCES.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={source === key}
                onClick={() => setSource(key)}
                className={cn("h-8 rounded-[6px] text-[13px] font-medium transition-colors", source === key ? "bg-hover text-ink" : "text-ink-muted hover:text-ink")}
              >
                {label}
              </button>
            ))}
          </div>
          {source === "intake" ? <IntakeImportForm topics={intakeTopics} /> : <ImportQuestionForm />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
