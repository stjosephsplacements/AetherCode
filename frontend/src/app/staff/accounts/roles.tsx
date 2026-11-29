"use client";

import { Plus, X } from "@phosphor-icons/react/ssr";
import { useActionState, useState } from "react";
import { ActionForm, Checkbox, Field, FormMessage, Select, initialActionState } from "@/components/staff/form";
import { Dialog, DialogContent, DialogTrigger, modalForm } from "@/components/ui/dialog";
import { grantRole, revokeRole } from "./actions";

export type RoleChip = { id: string; label: string };
type Option = { id: string; name: string };
type BatchOption = Option & { departmentId: string };

const ROLE_LABELS = {
  college_admin: "College administrator",
  department_user: "Faculty of a department",
  mentor: "Mentor of batches",
  placement_user: "Placement officer",
} as const;

/** A staff member's roles, each removable, and a modal to give another (ADR-0043 audits both). */
export function RoleEditor({
  collegeId,
  principalId,
  name,
  roles,
  departments,
  batches,
  placements = [],
}: {
  collegeId: string;
  principalId: string;
  name: string;
  roles: RoleChip[];
  departments: Option[];
  batches: BatchOption[];
  placements?: Option[];
}) {
  const [revoked, revokeAction] = useActionState(revokeRole, initialActionState);
  const [role, setRole] = useState<keyof typeof ROLE_LABELS>("department_user");
  const [mentorDept, setMentorDept] = useState(departments[0]?.id ?? "");
  const [open, setOpen] = useState(false);
  const mentorBatches = batches.filter((batch) => batch.departmentId === mentorDept);
  const id = `role-${principalId}`;
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {roles.map((chip) => (
          <form key={chip.id} action={revokeAction} className="inline-flex max-w-full items-center gap-1 rounded-pill border border-line-strong py-0.5 pl-2.5 pr-1 text-[12.5px] text-ink">
            <span className="truncate" title={chip.label}>
              {chip.label}
            </span>
            <input type="hidden" name="role_assignment_id" value={chip.id} />
            <input type="hidden" name="college_id" value={collegeId} />
            <button type="submit" aria-label={`Remove ${chip.label} from ${name}`} className="grid size-5 shrink-0 place-items-center rounded-pill text-ink-muted hover:bg-hover hover:text-danger">
              <X className="size-3" />
            </button>
          </form>
        ))}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger className="inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-[12.5px] font-medium text-brand transition-colors hover:bg-hover">
            <Plus aria-hidden className="size-3" />
            Add role
          </DialogTrigger>
          <DialogContent title={`Give ${name} a role`} description="A role decides what they can open and change.">
            <div className="min-h-0 overflow-y-auto p-6 pt-4">
              <ActionForm action={grantRole} submitLabel="Give role" onSuccess={() => setOpen(false)} {...modalForm}>
                <input type="hidden" name="principal_id" value={principalId} />
                <input type="hidden" name="college_id" value={collegeId} />
                <Field label="Role" htmlFor={id}>
                  <Select id={id} name="role" value={role} onValueChange={(value) => setRole(value as keyof typeof ROLE_LABELS)}>
                    {Object.entries(ROLE_LABELS)
                      // Placement scopes are visible only to platform administrators.
                      .filter(([value]) => value !== "placement_user" || placements.length > 0)
                      .map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                  </Select>
                </Field>
                {role === "department_user" && (
                  <Field label="Department" htmlFor={`${id}-department`}>
                    <Select id={`${id}-department`} name="department_id">
                      {departments.map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                {role === "placement_user" && (
                  <Field label="Placement department" htmlFor={`${id}-placement`}>
                    <Select id={`${id}-placement`} name="placement_department_id">
                      {placements.map((placement) => (
                        <option key={placement.id} value={placement.id}>
                          {placement.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
                {role === "mentor" && (
                  <>
                    <Field label="Department" htmlFor={`${id}-mentor`}>
                      <Select id={`${id}-mentor`} name="mentor_department_id" value={mentorDept} onValueChange={setMentorDept}>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <fieldset className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto text-sm">
                      <legend className="mb-2 text-[13px] font-medium text-ink">Batches</legend>
                      {mentorBatches.length === 0 ? (
                        <p className="col-span-2 text-[13px] text-ink-muted">No active batches in this department.</p>
                      ) : (
                        mentorBatches.map((batch) => (
                          <label key={batch.id} className="flex items-center gap-2">
                            <Checkbox name="batch_id" value={batch.id} />
                            {batch.name}
                          </label>
                        ))
                      )}
                    </fieldset>
                  </>
                )}
              </ActionForm>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <FormMessage state={revoked} />
    </div>
  );
}
