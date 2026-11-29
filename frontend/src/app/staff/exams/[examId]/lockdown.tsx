import { DownloadSimple } from "@phosphor-icons/react/ssr";
import { ActionForm, Checkbox, Field, TextArea } from "@/components/staff/form";
import { Button } from "@/components/ui/button";
import type { SebPolicy } from "@/lib/api-types";
import { cn } from "@/lib/utils";
import { saveSebPolicy } from "../actions";
import { Block } from "./exam-blocks";

/** Exact IP or CIDR containing the address (lab diagnostic only; SEB enforces for real). */
function ipAllowed(address: string, networks: string[]): boolean {
  if (networks.length === 0) return true;
  for (const network of networks) {
    const trimmed = network.trim();
    if (!trimmed) continue;
    if (!trimmed.includes("/")) {
      if (trimmed === address) return true;
      continue;
    }
    const [base, bitsRaw] = trimmed.split("/");
    const bits = Number(bitsRaw);
    if (!base || !Number.isInteger(bits) || bits < 0 || bits > 32) continue;
    const toInt = (ip: string) => ip.split(".").reduce((value, part) => (value << 8) + (Number(part) & 255), 0) >>> 0;
    try {
      const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
      if ((toInt(address) & mask) === (toInt(base) & mask)) return true;
    } catch {
      /* ignore malformed */
    }
  }
  return false;
}

/** Safe Exam Browser and lab network limits for one exam. */
export function Lockdown({ tenantId, examId, title, seb, viewerIP }: { tenantId: string; examId: string; title: string; seb: SebPolicy | null; viewerIP: string | null }) {
  const lockedIn = viewerIP ? ipAllowed(viewerIP, seb?.allowed_networks ?? []) : false;
  return (
    <Block title="Lab lockdown" note="Limit the exam to the lab's Safe Exam Browser, its network, or both. Checked on every request while the exam is open.">
      <div className="space-y-4 border-t border-line px-6 py-4">
        <ActionForm action={saveSebPolicy} submitLabel="Save lockdown" submitVariant="secondary" submitClassName="w-full !rounded-[8px]">
          <input type="hidden" name="exam_id" value={examId} />
          <input type="hidden" name="title" value={title} />
          <label className="flex items-center gap-2 text-sm text-ink">
            <Checkbox name="enabled" defaultChecked={seb?.enabled ?? false} />
            Require Safe Exam Browser
          </label>
          <Field label="Extra keys (optional)" htmlFor="seb-keys" hint="The launch file is accepted automatically. Add a Browser Exam Key or Config Key only for your own SEB setup, one per line.">
            <TextArea id="seb-keys" name="accepted_keys" defaultValue={(seb?.accepted_keys ?? []).join("\n")} className="!min-h-16 font-mono text-xs" spellCheck={false} />
          </Field>
          <Field label="Lab networks" htmlFor="seb-networks" hint="The lab's public address or range, one per line. Empty allows any network.">
            <TextArea id="seb-networks" name="allowed_networks" defaultValue={(seb?.allowed_networks ?? []).join("\n")} className="!min-h-16 font-mono text-xs" spellCheck={false} />
          </Field>
          <p className="text-[12.5px] text-ink-muted">
            This browser&apos;s address: <span className="font-mono text-ink">{viewerIP ?? "unknown"}</span>
            {viewerIP && (seb?.allowed_networks?.length ?? 0) > 0 && <span className={cn("block", lockedIn ? "text-success" : "text-danger")}>{lockedIn ? "Matches the lab list" : "Outside the lab list"}</span>}
          </p>
        </ActionForm>
        {seb?.enabled && (
          <Button asChild variant="secondary" size="sm" className="w-full !rounded-[8px]">
            <a href={`/api/seb/v1/tenants/${tenantId}/exams/${examId}/seb-policy/launch-file`} download>
              <DownloadSimple />
              Download SEB launch file
            </a>
          </Button>
        )}
      </div>
    </Block>
  );
}
