import Link from "next/link";
import { EditDialog } from "@/components/staff/edit-dialog";
import { Button } from "@/components/ui/button";
import type { ExamVersion } from "@/lib/api-types";
import { formatDuration, formatWindow, isoToCollegeTime } from "@/lib/utils";
import { updateExamDetails } from "../actions";
import { Block } from "./exam-blocks";

/** Step one of a draft that already exists: what was entered, and the way to change it. */
export function DetailsStep({ examId, version }: { examId: string; version: ExamVersion }) {
  const rows = [
    { label: "Title", value: version.title },
    { label: "Open to start", value: formatWindow(version.opens_at, version.closes_at) },
    { label: "Each student gets", value: formatDuration(version.duration_seconds) },
    { label: "Instructions", value: version.instructions_markdown },
  ];
  return (
    <Block
      title="Details"
      note="You can change these until the exam is published."
      actions={
        <EditDialog
          label="Edit details"
          title="Edit exam"
          description="Times are in the college's time zone. Students are told the new window once it is published."
          fields={[
            { name: "title", label: "Title", value: version.title },
            { name: "instructions", label: "Instructions (Markdown)", value: version.instructions_markdown, kind: "textarea" },
            { name: "opens_at", label: "Opens", value: isoToCollegeTime(version.opens_at), kind: "datetime" },
            { name: "closes_at", label: "Closes", value: isoToCollegeTime(version.closes_at), kind: "datetime" },
            { name: "duration_minutes", label: "Minutes per student", value: String(Math.round(version.duration_seconds / 60)), kind: "number", min: 1, max: 720 },
          ]}
          onSave={async (changes) => {
            "use server";
            return updateExamDetails(version.id, version.content_version, examId, changes);
          }}
        />
      }
    >
      <dl className="divide-y divide-line border-t border-line">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-1 px-6 py-3 text-[13.5px] sm:grid-cols-[12rem_minmax(0,1fr)]">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd className="whitespace-pre-line text-ink [overflow-wrap:anywhere]">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-end border-t border-line px-6 py-4">
        <Button asChild className="!rounded-[8px]">
          <Link href={`/staff/exams/${examId}?step=questions`}>Continue to questions</Link>
        </Button>
      </div>
    </Block>
  );
}
