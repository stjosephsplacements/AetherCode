import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ProfileLink, PracticeProgress } from "@/lib/api-types";
import { brandFor } from "@/lib/server/branding";
import { communityList } from "@/lib/server/community";
import { platformStats } from "@/lib/server/platforms";
import { gateway } from "@/lib/server/gateway";
import { requireViewer } from "@/lib/server/session";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "My resume" };

export default async function ResumePage() {
  const viewer = await requireViewer();
  if (!viewer.tenantId) redirect("/student");

  const [links, progress, brand] = await Promise.all([
    communityList<ProfileLink>(viewer.tenantId, "profile-links").catch(() => []),
    gateway<PracticeProgress>(`/question-bank/v1/tenants/${viewer.tenantId}/practice/progress`).catch(() => null),
    brandFor(viewer.tenantId),
  ]);

  const institutionName = brand.name || "Engineering Institute";
  const stats = await platformStats(links);

  return (
    <div className="animate-enter mx-auto flex max-w-4xl flex-col gap-3 pb-12">
      <header className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Resume</h1>
          <p className="text-[13px] text-ink-muted">Your placement profile on one printable sheet.</p>
        </div>
        <PrintButton />
      </header>

      {/* Printable sheet */}
      <div className="overflow-hidden rounded-panel border border-line bg-surface print:border-none">
        <div className="flex flex-col justify-between gap-4 px-6 py-6 sm:flex-row sm:items-center sm:px-8">
          <div className="min-w-0">
            <h2 className="text-[26px] font-semibold tracking-[-0.025em] text-ink [overflow-wrap:anywhere]">{viewer.displayName || "Student"}</h2>
            <p className="text-sm text-ink">{institutionName}</p>
            <p className="text-[13px] text-ink-muted">{viewer.username || "Student ID"}</p>
          </div>
          <dl className="flex gap-8">
            {[
              ["Problems solved here", progress?.solved ?? 0],
              ["Profiles linked", stats.length],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-[12px] text-ink-muted">{label}</dt>
                <dd className="text-[2.1rem] font-semibold leading-tight tabular-nums text-neon-text print:text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <section className="border-t border-line px-6 py-5 sm:px-8">
          <h3 className="text-[15px] font-semibold text-ink">Coding profiles</h3>
          {stats.length === 0 ? (
            <p className="mt-1 text-[13px] text-ink-muted">No external coding profiles linked yet. Add handles in your profile.</p>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {stats.map((stat) => (
                <li key={stat.platform} className="rounded-[8px] border border-line px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold capitalize text-ink">{stat.platform}</span>
                    <a href={stat.url} target="_blank" rel="noopener noreferrer" className="truncate text-[12.5px] text-ink underline underline-offset-4">
                      {stat.handle}
                    </a>
                  </div>
                  {stat.lines && stat.lines.length > 0 ? (
                    <ul className="mt-2 space-y-0.5 text-[12px] text-ink-muted">
                      {stat.lines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[12px] text-ink-muted">Profile linked</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border-t border-line px-6 py-5 sm:px-8">
          <h3 className="text-[15px] font-semibold text-ink">Education</h3>
          <p className="mt-1 text-sm text-ink">{institutionName}</p>
        </section>
      </div>
    </div>
  );
}
