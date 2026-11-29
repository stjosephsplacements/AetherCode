"use client";

import { useActionState, useEffect } from "react";
import { AuthError, AuthSubmit, PasswordInput, authLabelClass } from "@/components/site/auth-fields";
import { type ResetState, completeReset } from "./actions";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(completeReset, { error: null });
  // The token now lives in the hidden field only: drop it from the address bar, history and any later Referer.
  // Without JavaScript this never runs and the form still works from the address.
  useEffect(() => {
    if (window.location.search) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="token" value={token} />
      <div className="space-y-2">
        <label htmlFor="password" className={authLabelClass}>
          New password
        </label>
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={12} required autoFocus />
        <p className="text-[13px] text-ink-subtle">At least 12 characters, with at least one letter and one number.</p>
      </div>
      <div className="space-y-2">
        <label htmlFor="confirm" className={authLabelClass}>
          New password again
        </label>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={12} required />
      </div>
      {state.error && <AuthError>{state.error}</AuthError>}
      <AuthSubmit pending={pending} busy="Saving...">
        Save password
      </AuthSubmit>
    </form>
  );
}
