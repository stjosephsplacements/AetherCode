"use client";

import { useActionState } from "react";
import { AuthError, AuthNotice, AuthSubmit, authFieldClass, authLabelClass } from "@/components/site/auth-fields";
import { type ForgotState, requestReset } from "./actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestReset, { error: null, sent: false, email: "" });
  if (state.sent) {
    return (
      <AuthNotice>
        If an account uses that email and password reset by email is set up on this site, a link is on its way. If nothing arrives in a few minutes, ask your exam administrator to reset your password.
      </AuthNotice>
    );
  }
  return (
    <form action={action} className="space-y-5" noValidate>
      <div className="space-y-2">
        <label htmlFor="email" className={authLabelClass}>
          Email address
        </label>
        <input id="email" name="email" type="email" defaultValue={state.email} autoComplete="email" autoCapitalize="none" spellCheck={false} required autoFocus className={authFieldClass} />
      </div>
      {state.error && <AuthError>{state.error}</AuthError>}
      <AuthSubmit pending={pending} busy="Sending...">
        Email me a link
      </AuthSubmit>
      <p className="text-[13.5px] leading-relaxed text-ink-subtle">
        Students sign in with a roll number and have no email on file: ask your invigilator or faculty to reset your password.
      </p>
    </form>
  );
}
