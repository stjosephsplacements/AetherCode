"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthError, AuthSubmit, PasswordInput, authFieldClass, authLabelClass } from "@/components/site/auth-fields";
import { type LoginState, login } from "./actions";

export function LoginForm({ next, resetByEmail }: { next: string; resetByEmail: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, { error: null, identifier: "" });

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <div className="space-y-2">
        <label htmlFor="identifier" className={authLabelClass}>
          Roll number or username
        </label>
        <input
          id="identifier"
          name="identifier"
          defaultValue={state.identifier}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          autoFocus
          className={authFieldClass}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className={authLabelClass}>
          Password
        </label>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </div>
      {state.error && <AuthError>{state.error}</AuthError>}
      <AuthSubmit pending={pending} busy="Checking...">
        Sign in
      </AuthSubmit>
      {resetByEmail && (
        <p className="text-center text-[14px]">
          <Link href="/auth/forgot-password" className="text-ink-muted underline-offset-4 transition-colors hover:text-ink hover:underline">
            Forgot password?
          </Link>
        </p>
      )}
    </form>
  );
}
