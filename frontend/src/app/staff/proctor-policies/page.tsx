import type { Metadata } from "next";
import Link from "next/link";
import { Blank, Block, Figures } from "@/app/staff/exams/[examId]/exam-blocks";
import { ActionForm, Field, TextInput } from "@/components/staff/form";
import { LoadError, PageHeader } from "@/components/staff/page-header";
import { Badge } from "@/components/ui/card";
import type { ProctorPolicy } from "@/lib/api-types";
import { listAllProctorPolicies, listProctorPolicyVersions } from "@/lib/server/proctor-policies";
import { requireCollege } from "@/lib/server/staff";
import { createPolicy } from "./actions";
import { PolicyBodyFields } from "./policy-fields";

export const metadata: Metadata = { title: "Proctor policies" };

export default async function ProctorPoliciesPage() {
  const { tenantId } = await requireCollege();
  let policies: ProctorPolicy[];
  let publishedByPolicy: Record<string, number>;
  try {
    policies = await listAllProctorPolicies(tenantId);
    publishedByPolicy = Object.fromEntries(
      await Promise.all(
        policies.map(async (policy) => {
          const versions = await listProctorPolicyVersions(tenantId, policy.id, "published");
          return [policy.id, versions.length] as const;
        }),
      ),
    );
  } catch (error) {
    return (
      <div className="animate-enter">
        <PageHeader title="Proctor policies" />
        <LoadError error={error} />
      </div>
    );
  }

  const published = policies.filter((policy) => publishedByPolicy[policy.id]).length;

  return (
    <div className="animate-enter">
      <PageHeader
        title="Proctor policies"
        description="Webcam rules for exams: which violations count, cooldown, and when to auto-submit."
      />

      <div className="flex flex-col gap-3">
        <Figures
          items={[
            { label: "Policies", value: policies.length, note: "in this college" },
            { label: "Published", value: published, note: "ready to attach to an exam" },
            { label: "Draft only", value: policies.length - published, note: "need a published version" },
          ]}
        />
        <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <Block title="Policies" note="Open one to edit versions and publish.">
            {policies.length === 0 ? (
              <Blank title="No policies yet." className="border-t border-line">
                Create one, then attach it when you schedule an exam.
              </Blank>
            ) : (
              <ul className="divide-y divide-line border-t border-line" aria-label="Proctor policies">
                {policies.map((policy) => {
                  const count = publishedByPolicy[policy.id] ?? 0;
                  return (
                    <li key={policy.id}>
                      <Link href={`/staff/proctor-policies/${policy.id}`} className="flex items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-hover">
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-medium text-ink">{policy.name}</span>
                          <span className="block text-[12px] text-ink-subtle">{policy.id.slice(0, 8)}</span>
                        </span>
                        <Badge tone={count ? "success" : "warning"}>{count ? `${count} published` : "No published version"}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Block>
          <Block title="New policy" note="Name the rules, then attach a published version when you schedule an exam.">
            <div className="border-t border-line px-6 py-5">
              <ActionForm action={createPolicy} submitLabel="Create policy">
                <Field label="Name" htmlFor="policy-name">
                  <TextInput id="policy-name" name="name" required maxLength={160} placeholder="Lab camera rules" />
                </Field>
                <PolicyBodyFields idPrefix="policy" publishDefaultChecked publishLabel="Publish immediately" />
              </ActionForm>
            </div>
          </Block>
        </div>
      </div>
    </div>
  );
}
