import type { Icon } from "@phosphor-icons/react";
import { ArrowRight, BookOpen, Briefcase, Buildings, ChartBar, Check, Lock, NotePencil, Question, Scroll, Stack, Users } from "@phosphor-icons/react/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { card, plural } from "@/app/admin/_dashboard/blocks";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { type SetupKey, setupSteps } from "@/lib/server/setup";
import { requireStaff } from "@/lib/server/staff";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Get started" };

const META: Record<SetupKey, { icon: Icon; minutes: string; cta: string }> = {
  college: { icon: Buildings, minutes: "1 min", cta: "Create college" },
  department: { icon: Stack, minutes: "2 min", cta: "Add department" },
  batch: { icon: Stack, minutes: "1 min", cta: "Add batch" },
  placement: { icon: Briefcase, minutes: "2 min", cta: "Add placement" },
  students: { icon: Users, minutes: "5 min", cta: "Enrol students" },
  questions: { icon: BookOpen, minutes: "10 min", cta: "Write questions" },
  exam: { icon: NotePencil, minutes: "3 min", cta: "Schedule exam" },
};

type Row = { key: string; title: string; text: string; href: string; cta: string; Icon: Icon; done?: boolean; blocked?: boolean; next?: boolean; meta?: string };

const FACULTY: Row[] = [
  { key: "questions", Icon: BookOpen, title: "Browse questions", text: "All published questions available for exams.", href: "/staff/questions", cta: "Open" },
  { key: "exam", Icon: NotePencil, title: "Create an exam", text: "Pick questions, set a window and assign to a batch.", href: "/staff/exams/new", cta: "New exam" },
  { key: "analytics", Icon: ChartBar, title: "Analytics", text: "Scores and student performance.", href: "/staff/analytics", cta: "Open" },
  { key: "students", Icon: Users, title: "Students", text: "Enrol, import and manage accounts.", href: "/staff/students", cta: "Open" },
];

const SHORTCUTS: Row[] = [
  { key: "dashboard", Icon: ChartBar, title: "Dashboard", text: "Live exams, queue health and recent activity.", href: "/staff", cta: "Open" },
  { key: "help", Icon: Question, title: "Help", text: "Guides for enrolment, exams and results.", href: "/staff/help", cta: "Read guides" },
];

/** Shortcuts only an administrator may open. */
const ADMIN_SHORTCUTS: Row[] = [{ key: "audit", Icon: Scroll, title: "Audit log", text: "What staff changed, refused attempts included.", href: "/staff/audit", cta: "Open" }];

export default async function GetStartedPage() {
  const staff = await requireStaff();
  let steps;
  try {
    steps = staff.canManageAccounts ? await setupSteps(staff) : [];
  } catch (error) {
    return (
      <>
        <PageHeader title="Get started" />
        <LoadError error={error} />
      </>
    );
  }

  const firstName = staff.viewer.displayName.split(" ")[0] || staff.viewer.username;
  const guided = staff.canManageAccounts && steps.length > 0;
  const done = steps.filter((step) => step.done).length;
  const complete = guided && done === steps.length;
  const current = steps.find((step) => !step.done && !step.blocked);
  const left = steps.length - done;

  const rows: Row[] = guided
    ? steps.map((step) => ({
        key: step.key,
        title: step.title,
        text: step.blocked ?? step.text,
        href: step.href,
        cta: step.done ? "Open" : META[step.key].cta,
        done: step.done,
        blocked: Boolean(step.blocked),
        next: step === current,
        meta: META[step.key].minutes,
        Icon: META[step.key].icon,
      }))
    : FACULTY;
  const shortcuts = staff.canManageAccounts ? [...SHORTCUTS, ...ADMIN_SHORTCUTS] : SHORTCUTS;

  // One thing to do next.
  const focus = !guided
    ? { title: "Ready when you are.", text: "No setup checklist for your role. Go straight to writing questions and running exams.", href: "/staff/exams/new", cta: "New exam" }
    : current
      ? {
          title: left === 1 ? "One step to go." : `${left} steps to go.`,
          text: `Next: ${current.title.toLowerCase()}. ${current.text}`,
          href: current.href,
          cta: META[current.key].cta,
        }
      : complete
        ? { title: "Everything is set up.", text: "Run exams from the dashboard, or invite staff from Staff accounts.", href: "/staff", cta: "Open the dashboard" }
        : { title: `${plural(left, "step")} waiting.`, text: "Each remaining step needs an earlier one first.", href: "/staff/help", cta: "Read guides" };

  return (
    // Edge to edge, like the admin pages. Side by side the two columns share a height; stacked, the checklist comes before the shortcuts.
    <div className="animate-enter -mt-4 grid gap-3 sm:-mx-4 xl:grid-cols-2 xl:grid-rows-[auto_1fr]">
      <section aria-label="Next step" className={cn(card, "flex flex-col gap-6 p-6")}>
        <p className="text-[13px] text-ink-muted">Welcome, {firstName}</p>
        <div>
          <h1 className="font-[family-name:var(--font-display-serif)] text-[2.4rem] font-normal leading-[1.05] tracking-[-0.015em] text-ink [text-wrap:balance] sm:text-[3.2rem]">{focus.title}</h1>
          <p className="mt-2 max-w-[60ch] text-[14.5px] leading-relaxed text-ink-muted [text-wrap:pretty]">{focus.text}</p>
        </div>
        <Link href={focus.href} className="inline-flex h-10 items-center gap-2 self-start rounded-[8px] bg-ink px-4 text-[14px] font-medium text-canvas transition-opacity hover:opacity-85">
          {focus.cta}
          <ArrowRight aria-hidden className="size-4" />
        </Link>
        {guided && (
          <div className="border-t border-line pt-5">
            <div className="flex gap-1" role="img" aria-label={`${done} of ${steps.length} steps done`}>
              {steps.map((step) => (
                <span key={step.key} className={cn("h-1.5 flex-1 rounded-pill", step.done ? "bg-neon" : "bg-hover")} />
              ))}
            </div>
            <p className="mt-2 text-[12.5px] tabular-nums text-ink-subtle">
              {done} of {steps.length} steps done
            </p>
          </div>
        )}
      </section>

      <section aria-label={guided ? "Setup checklist" : "What you can do"} className={cn(card, "flex flex-col overflow-hidden xl:col-start-2 xl:row-span-2 xl:row-start-1")}>
        <h2 className="px-6 py-5 text-[15px] font-semibold tracking-[-0.01em] text-ink">{guided ? "Setup checklist" : "What you can do"}</h2>
        <Rows rows={rows} ordered />
      </section>

      <section aria-label="Day to day" className={cn(card, "flex flex-col overflow-hidden xl:col-start-1")}>
        <h2 className="px-6 py-5 text-[15px] font-semibold tracking-[-0.01em] text-ink">Day to day</h2>
        <Rows rows={shortcuts} />
      </section>
    </div>
  );
}

/** Rows that share the card's height, each a way into one page. */
function Rows({ rows, ordered = false }: { rows: Row[]; ordered?: boolean }) {
  const List = ordered ? "ol" : "ul";
  return (
    <List className="flex flex-1 flex-col divide-y divide-line border-t border-line">
      {rows.map((row) => {
        const body = (
          <>
            <span
              aria-hidden
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-pill border",
                row.done ? "border-neon/40 bg-neon/10 text-neon-text" : row.next ? "border-ink-subtle text-ink" : "border-line-strong text-ink-muted",
              )}
            >
              {row.done ? <Check weight="bold" className="size-4" /> : row.blocked ? <Lock className="size-3.5" /> : <row.Icon className="size-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 text-[14px] font-medium text-ink">
                {row.title}
                {row.done && <span className="sr-only">, done</span>}
                {row.next && <span className="rounded-pill border border-neon/40 bg-neon/10 px-2 text-[11.5px] text-neon-text">Next</span>}
                {row.meta && !row.done && <span className="text-[12px] font-normal text-ink-subtle">{row.meta}</span>}
              </span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-muted">{row.text}</span>
            </span>
          </>
        );
        const box = "flex w-full items-center gap-4 px-6 py-3.5";
        return (
          <li key={row.key} className={cn("flex flex-1", row.next && "bg-neon/5")}>
            {row.blocked ? (
              <div aria-disabled="true" className={cn(box, "opacity-50")}>
                {body}
              </div>
            ) : (
              <Link href={row.href} className={cn(box, "transition-colors hover:bg-hover")}>
                {body}
                <span className="shrink-0 text-[13px] font-medium text-brand">{row.cta}</span>
              </Link>
            )}
          </li>
        );
      })}
    </List>
  );
}
