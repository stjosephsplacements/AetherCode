import type { Metadata } from "next";
import type { Icon } from "@phosphor-icons/react";
import { ArrowRight, Briefcase, Buildings, ChartDonut, Check, Palette, Plus, Pulse, Scroll, UserGear, Warning } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { CardHead, card, plural } from "@/app/admin/_dashboard/blocks";
import { CollegeLink } from "@/components/college-link";
import { Table } from "@/components/staff/page-header";
import { COLLEGE_PARTS, doneParts, nextCollegeGap } from "@/lib/admin-setup";
import { brandFor } from "@/lib/server/branding";
import { listPlacement } from "@/lib/server/directory";
import { listSuperAdmins } from "@/lib/server/people";
import { collegeReadiness } from "@/lib/server/readiness";
import { requireAdmin } from "@/lib/server/staff";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Get started" };

type Step = { key: string; title: string; text: string; href: string; cta: string; done: boolean; optional?: boolean; Icon: Icon };

const SHORTCUTS: { href: string; title: string; text: string; Icon: Icon }[] = [
  { href: "/admin/dashboard", title: "Dashboard", text: "Exams, judging and colleges in numbers", Icon: ChartDonut },
  { href: "/admin/incidents", title: "Incidents", text: "Open problems and live exam controls", Icon: Warning },
  { href: "/admin/status", title: "System status", text: "Service health and the judge queue", Icon: Pulse },
  { href: "/admin/audit", title: "Audit log", text: "What staff changed, across colleges", Icon: Scroll },
];

const openHref = (collegeId: string, page: string) => `/admin/open?college=${collegeId}&next=${encodeURIComponent(page)}`;

/** The way from an empty platform to a first exam: the platform's own steps, then where each college stands. */
export default async function AdminGetStarted() {
  const staff = await requireAdmin();
  const firstName = staff.viewer.displayName.split(" ")[0] || staff.viewer.username;
  const [admins, placement, brand, colleges] = await Promise.all([
    listSuperAdmins(staff.tenants, staff.viewer).catch(() => []),
    listPlacement().catch(() => ({ organizations: [], readable: false as const })),
    brandFor(null),
    collegeReadiness(staff.tenants),
  ]);
  const tracks = placement.readable ? placement.organizations.reduce((sum, organization) => sum + organization.departments.length, 0) : 0;
  const hasCollege = colleges.length > 0;
  // Unreadable is not empty: a service that is down does not undo a step.
  const hasPlacement = !placement.readable || tracks > 0;

  const steps: Step[] = [
    {
      key: "college",
      title: "Create a college",
      text: hasCollege ? `${plural(colleges.length, "college")} on the platform.` : "Departments, students and exams all belong to one.",
      href: "/admin/colleges",
      cta: hasCollege ? "Manage" : "Add a college",
      done: hasCollege,
      Icon: Buildings,
    },
    {
      key: "placement",
      title: "Set up placement",
      text: tracks ? `${plural(tracks, "placement department")} to enrol students under.` : "Students are enrolled under a placement department.",
      href: "/admin/placement/departments",
      cta: hasPlacement ? "Review" : "Set up placement",
      done: hasPlacement,
      Icon: Briefcase,
    },
    {
      key: "branding",
      title: "Add your branding",
      text: "A name and logos for the centre of the top bar.",
      href: "/admin/branding",
      cta: brand.name || brand.logoURLs.length ? "Edit" : "Add branding",
      done: Boolean(brand.name || brand.logoURLs.length),
      optional: true,
      Icon: Palette,
    },
    {
      key: "admins",
      title: "Add administrators",
      text: "Share platform access, then narrow what each can do.",
      href: "/admin/admins",
      cta: "Add",
      done: admins.some((admin) => !admin.root),
      optional: true,
      Icon: UserGear,
    },
  ];

  const required = steps.filter((step) => !step.optional);
  const missing = required.filter((step) => !step.done);
  const gap = nextCollegeGap(colleges);
  const ready = colleges.filter((college) => doneParts(college) === COLLEGE_PARTS.length).length;
  const done = steps.filter((step) => step.done).length;

  // One thing to do next: a required platform step, then the first college with something missing.
  const focus = missing[0]
    ? {
        title: missing.length === 1 ? "One step to go." : `${missing.length} steps to go.`,
        text: `Next: ${missing[0].title.toLowerCase()}. ${missing[0].text}`,
        href: missing[0].href,
        cta: missing[0].cta,
        college: false,
      }
    : gap
      ? {
          title: "The platform is ready.",
          text: `Next: ${gap.part.verb} in ${gap.college.name}.`,
          href: openHref(gap.college.id, gap.part.page),
          cta: gap.part.verb.replace(/^./, (letter) => letter.toUpperCase()),
          college: true,
        }
      : { title: "Everything is set up.", text: "Every college has departments, batches, students and an exam.", href: "/admin/dashboard", cta: "Open the dashboard", college: false };

  const FocusLink = focus.college ? CollegeLink : Link;

  return (
    // Fills the work area edge to edge, like the Overview: the second row takes the spare height.
    <div className="animate-enter -mb-12 -mt-4 flex min-h-[calc(100%+4rem)] flex-col sm:-mx-4">
      <div className="grid flex-1 gap-3 xl:grid-cols-3 xl:grid-rows-[auto_minmax(16rem,1fr)]">
        <section aria-label="Next step" className={cn(card, "flex flex-col justify-between gap-8 p-6 xl:col-span-2")}>
          <p className="text-[13px] text-ink-muted">Welcome, {firstName}</p>
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <h1 className="font-[family-name:var(--font-display-serif)] text-[2.4rem] font-normal leading-[1.05] tracking-[-0.015em] text-ink [text-wrap:balance] sm:text-[3.2rem]">{focus.title}</h1>
              <p className="mt-2 max-w-[60ch] text-[14.5px] leading-relaxed text-ink-muted [text-wrap:pretty]">{focus.text}</p>
            </div>
            <FocusLink href={focus.href} className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-control bg-ink px-4 text-[14px] font-medium text-canvas transition-opacity hover:opacity-85 md:self-auto">
              {focus.cta}
              <ArrowRight aria-hidden className="size-4" />
            </FocusLink>
          </div>
          <dl className="grid grid-cols-3 gap-4 border-t border-line pt-5">
            {[
              { label: "Platform steps", value: `${done}/${steps.length}` },
              { label: "Colleges ready", value: hasCollege ? `${ready}/${colleges.length}` : "–" },
              { label: "Placement departments", value: placement.readable ? tracks : "–" },
            ].map((figure) => (
              <div key={figure.label} className="flex flex-col-reverse">
                <dt className="mt-1.5 text-[12.5px] text-ink-subtle">{figure.label}</dt>
                <dd className="text-[2rem] font-medium leading-none tracking-[-0.03em] tabular-nums text-neon-text">{figure.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-label="Platform checklist" className={cn(card, "flex flex-col overflow-hidden")}>
          <div className="px-6 py-5">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Platform checklist</h2>
            <div className="mt-3 flex gap-1" role="img" aria-label={`${done} of ${steps.length} steps done`}>
              {steps.map((step) => (
                <span key={step.key} className={cn("h-1.5 flex-1 rounded-pill", step.done ? "bg-neon" : "bg-hover")} />
              ))}
            </div>
          </div>
          <ol className="flex flex-1 flex-col divide-y divide-line border-t border-line">
            {steps.map((step) => (
              <li key={step.key} className="flex flex-1">
                <Link href={step.href} className="group flex w-full items-center gap-4 px-6 py-3.5 transition-colors hover:bg-hover">
                  <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-pill border", step.done ? "border-neon/40 bg-neon/10 text-neon-text" : "border-line-strong text-ink-muted")}>
                    {step.done ? <Check weight="bold" className="size-4" /> : <step.Icon className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 text-[14px] font-medium text-ink">
                      {step.title}
                      <span className="sr-only">{step.done ? ", done" : ", not done"}</span>
                      {step.optional && !step.done && <span className="text-[12px] font-normal text-ink-subtle">Optional</span>}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-muted">{step.text}</span>
                  </span>
                  <span className="shrink-0 text-[13px] font-medium text-brand">{step.cta}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section aria-label="College readiness" className={cn(card, "flex flex-col overflow-hidden xl:col-span-2")}>
          <CardHead title="College readiness" note="What each college has on the way to its first exam. Choose a cell to open that page." href="/admin/colleges" link="Manage colleges" />
          {!hasCollege ? (
            <p className="grid flex-1 place-items-center border-t border-line px-6 py-10 text-center text-[13.5px] text-ink-muted">No colleges yet. Add one and its progress appears here.</p>
          ) : (
            <div className="max-h-[28rem] flex-1 overflow-y-auto">
              <Table flush head={["College", ...COLLEGE_PARTS.map((part) => part.label), "Ready"]}>
                {colleges.map((college) => (
                  <tr key={college.id}>
                    <td className="px-4 py-3 font-medium text-ink">
                      <CollegeLink href={openHref(college.id, "/staff")} className="hover:text-brand">
                        {college.name}
                      </CollegeLink>
                    </td>
                    {COLLEGE_PARTS.map((part) => {
                      const state = college.parts[part.key];
                      return (
                        <td key={part.key} className="px-4 py-2">
                          <CollegeLink
                            href={openHref(college.id, part.page)}
                            aria-label={`${part.label} in ${college.name}: ${state === null ? "cannot tell" : state ? "added" : "missing"}`}
                            className={cn(
                              "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-control border px-2.5 text-[12.5px] transition-colors hover:bg-hover",
                              state ? "border-neon/40 bg-neon/10 text-neon-text" : state === false ? "border-dashed border-line-strong text-ink-muted" : "border-transparent text-ink-subtle",
                            )}
                          >
                            {state ? <Check aria-hidden weight="bold" className="size-3.5" /> : state === false ? <Plus aria-hidden className="size-3.5" /> : null}
                            {state === null ? "Can’t tell" : state ? "Added" : "Add"}
                          </CollegeLink>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 tabular-nums text-ink">
                      {doneParts(college)}/{COLLEGE_PARTS.length}
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </section>

        <section aria-label="Running the platform" className={cn(card, "flex flex-col overflow-hidden")}>
          <div className="px-6 py-5">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Running the platform</h2>
            <p className="mt-1 text-[13px] text-ink-muted">Where the day-to-day work happens.</p>
          </div>
          <ul className="grid flex-1 grid-cols-1 gap-px border-t border-line bg-line sm:grid-cols-2">
            {SHORTCUTS.map(({ href, title, text, Icon }) => (
              <li key={href} className="bg-surface">
                <Link href={href} className="group flex h-full flex-col justify-between gap-6 p-5 transition-colors hover:bg-hover">
                  <span className="flex items-center justify-between">
                    <Icon aria-hidden className="size-5 text-neon-text" />
                    <ArrowRight aria-hidden className="size-3.5 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                  </span>
                  <span>
                    <span className="block text-[14px] font-medium text-ink">{title}</span>
                    <span className="mt-1 block text-[12.5px] leading-snug text-ink-muted">{text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
