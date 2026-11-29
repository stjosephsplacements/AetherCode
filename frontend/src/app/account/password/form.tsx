"use client";

import { useActionState } from "react";
import { AuthError, AuthSubmit, PasswordInput, authLabelClass } from "@/components/site/auth-fields";
import { type ActionState, initialActionState } from "@/components/staff/form";
import { changePassword } from "./actions";

function PasswordField({
  id,
  name,
  label,
  autoComplete,
  autoFocus,
  minLength,
  hint,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: string;
  autoFocus?: boolean;
  minLength?: number;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className={authLabelClass}>
        {label}
      </label>
      <PasswordInput id={id} name={name} autoComplete={autoComplete} autoFocus={autoFocus} minLength={minLength} required />
      {hint && <p className="text-[13px] text-ink-subtle">{hint}</p>}
    </div>
  );
}

export function ChangePasswordForm({
  required,
  next,
}: {
  required: boolean;
  next: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(changePassword, initialActionState);
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <PasswordField
        id="current-password"
        name="current_password"
        label={required ? "Password you were given" : "Current password"}
        autoComplete="current-password"
        autoFocus
      />
      <PasswordField
        id="new-password"
        name="new_password"
        label="New password"
        autoComplete="new-password"
        minLength={12}
        hint="At least 12 characters"
      />
      <PasswordField
        id="confirm-password"
        name="confirm_password"
        label="New password again"
        autoComplete="new-password"
        minLength={12}
      />
      {state.error && <AuthError>{state.error}</AuthError>}
      <AuthSubmit pending={pending} busy="Saving…">
        Save password
      </AuthSubmit>
    </form>
  );
}
