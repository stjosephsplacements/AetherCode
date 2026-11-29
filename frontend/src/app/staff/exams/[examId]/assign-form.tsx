"use client";

import { Check, MagnifyingGlass } from "@phosphor-icons/react/ssr";
import { useState } from "react";
import { ActionForm, Field, Select, TextInput } from "@/components/staff/form";
import { cn } from "@/lib/utils";
import { assignExam } from "../actions";

type Option = { id: string; label: string };

/**
 * Assign one exam to as many batches (or departments) as you choose, in one go: tick them, or take
 * everything with Select all. The window is the same for all of them.
 */
export function AssignForm({
  examId,
  versionId,
  opens,
  closes,
  targets,
  onAssigned,
  modal,
}: {
  examId: string;
  versionId: string;
  opens: string;
  closes: string;
  targets: { batch: Option[]; department: Option[]; placement_department: Option[] };
  onAssigned?: () => void;
  /** In a modal: the way out and the row both buttons sit in. */
  modal?: { cancel: React.ReactNode; footerClassName: string };
}) {
  const [type, setType] = useState<keyof typeof targets>("batch");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const labels = { batch: "Batches", department: "College departments", placement_department: "Placement departments" };
  const options = targets[type];
  const shown = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));
  const toggle = (id: string) =>
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allShown = shown.length > 0 && shown.every((option) => chosen.has(option.id));

  return (
    <ActionForm {...modal} action={assignExam} submitDisabled={chosen.size === 0} submitLabel={chosen.size ? `Assign to ${chosen.size} selected` : "Assign exam"} onSuccess={() => {
      setChosen(new Set());
      onAssigned?.();
    }}>
      <input type="hidden" name="exam_id" value={examId} />
      <input type="hidden" name="version_id" value={versionId} />
      <input type="hidden" name="target_type" value={type} />
      {[...chosen].map((id) => (
        <span key={id}>
          <input type="hidden" name="target_id" value={id} />
          <input type="hidden" name={`label_${id}`} value={options.find((option) => option.id === id)?.label ?? ""} />
        </span>
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Assign to" htmlFor="assign-type">
          <Select
            id="assign-type"
            value={type}
            onValueChange={(value) => {
              setType(value as keyof typeof targets);
              setChosen(new Set());
              setQuery("");
            }}
          >
            {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
              <option key={key} value={key} disabled={targets[key].length === 0}>
                {labels[key]}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="mt-2">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] font-medium text-ink">
            {labels[type]} <span className="text-xs font-normal tabular-nums text-ink-subtle">{chosen.size} of {options.length} selected</span>
          </p>
          <div className="flex items-center gap-2">
            <label className="relative">
              <span className="sr-only">Search</span>
              <MagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-subtle" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" className="h-8 w-40 rounded-[8px] border border-line bg-canvas pl-8 pr-3 text-[13px] text-ink outline-none placeholder:text-ink-subtle focus:border-ink-subtle" />
            </label>
            <button
              type="button"
              onClick={() =>
                setChosen((current) => {
                  const next = new Set(current);
                  for (const option of shown) {
                    if (allShown) next.delete(option.id);
                    else next.add(option.id);
                  }
                  return next;
                })
              }
              className="h-8 rounded-[8px] border border-line px-3 text-[12.5px] font-medium text-ink-muted transition-colors hover:bg-hover hover:text-ink"
            >
              {allShown ? "Clear" : "Select all"}
            </button>
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="rounded-[8px] border border-line px-4 py-6 text-center text-sm text-ink-muted">Nothing matches.</p>
        ) : (
          <ul className="relative grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2" role="group" aria-label={labels[type]}>
            {shown.map((option) => {
              const on = chosen.has(option.id);
              return (
                <li key={option.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(option.id)}
                    className={cn("flex w-full items-center gap-2.5 rounded-[8px] border px-3 py-2 text-left text-[13.5px] transition-colors", on ? "border-neon/40 bg-neon/10 text-ink" : "border-line text-ink hover:border-line-strong hover:bg-hover")}
                  >
                    <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-neon-text bg-neon-text text-canvas" : "border-line-strong")}>{on && <Check className="size-3" />}</span>
                    <span className="min-w-0 [overflow-wrap:anywhere]">{option.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* The exam's own window suits most sittings, so changing it waits behind its name. */}
      <details className="rounded-[8px] border border-line">
        <summary className="cursor-pointer px-3 py-2.5 text-[13px] font-medium text-ink">Change availability or add extra time</summary>
        <div className="grid gap-4 border-t border-line p-3 sm:grid-cols-3">
          <Field label="Available from" htmlFor="assign-from">
            <TextInput id="assign-from" name="available_from" type="datetime-local" defaultValue={opens} required />
          </Field>
          <Field label="Available until" htmlFor="assign-until">
            <TextInput id="assign-until" name="available_until" type="datetime-local" defaultValue={closes} required />
          </Field>
          <Field label="Extra time (minutes)" htmlFor="assign-extra" hint="Optional accommodation added to each candidate's duration.">
            <TextInput id="assign-extra" name="extra_time_minutes" type="number" min={0} max={240} defaultValue="0" />
          </Field>
        </div>
      </details>
    </ActionForm>
  );
}
