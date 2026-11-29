"use client";

import { Markdown } from "@/components/markdown";
import { TextArea } from "@/components/staff/form";
import { SECTION_TEMPLATE, hasSections, toPlatformMarkdown } from "@/lib/statement-format";

const action = "rounded-[6px] px-2 py-0.5 text-[12.5px] font-medium text-ink-muted transition-colors hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-40";

/**
 * A statement beside what will be saved. Pasted plain text is converted to the platform format on save, as in
 * question intake; the preview already shows the result.
 */
export function StatementField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const formatted = toPlatformMarkdown(value);
  // Offered only when it would change more than the closing newline.
  const convertible = formatted.markdown.trim() !== value.trim();
  return (
    <div className="grid flex-1 gap-x-4 gap-y-3 lg:grid-cols-2 lg:grid-rows-[1fr_auto]">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-3">
          <label htmlFor={id} className="text-[13px] font-medium text-ink">
            Statement
          </label>
          <span className="flex gap-1">
            <button type="button" className={action} disabled={!convertible} onClick={() => onChange(formatted.markdown)} title="Turns pasted plain text into sections and LaTeX maths">
              Convert format
            </button>
            <button type="button" className={action} disabled={hasSections(value)} onClick={() => onChange(`${value.trimEnd()}${SECTION_TEMPLATE}`)}>
              Add sections
            </button>
          </span>
        </div>
        <TextArea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={"Read two integers a and b and print their sum.\n\n## Input Format\n\nOne line with `a b`.\n\n## Output Format\n\nPrint `a + b`."}
          className="min-h-72 flex-1 font-mono text-[13px]"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 text-[13px] font-medium text-ink">
          Preview, as saved
          {convertible && <span className="text-[12px] font-normal text-warning">Plain text found: converted when you save</span>}
        </p>
        <div className="relative min-h-72 flex-1 basis-0 overflow-auto rounded-[8px] border border-line p-4">
          {value.trim() ? <Markdown>{formatted.markdown}</Markdown> : <p className="text-sm text-ink-muted">The statement appears here as you write it.</p>}
        </div>
      </div>
      <p className="text-xs text-ink-muted lg:col-span-2">Markdown with LaTeX maths: $x^2$ inline, $$ ... $$ as a block, `code` and fenced code blocks.</p>
    </div>
  );
}
