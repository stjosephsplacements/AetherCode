import type { Metadata } from "next";
import { AuthCard } from "@/components/site/auth-card";
import { AuthError, AuthNotice } from "@/components/site/auth-fields";
import { passwordResetByEmail } from "@/lib/auth-paths";
import { brandFor } from "@/lib/server/branding";
import { LoginForm } from "./login-form";

const SSO_ERRORS: Record<string, string> = {
  unavailable: "The institutional sign-in is unreachable right now. Use your AetherCode password.",
  cancelled: "Sign-in was cancelled.",
  expired: "That sign-in took too long or was opened in another browser. Try again.",
  no_account: "Your institutional account has no AetherCode account yet. Ask your faculty to add you.",
  busy: "Too many sign-in attempts. Wait a minute and try again.",
  failed: "The sign-in could not be completed. Try again, or use your AetherCode password.",
};

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; sso?: string; reset?: string }> }) {
  const { next, sso, reset } = await searchParams;
  const ssoEnabled = process.env.AETHERCODE_SSO === "on";
  const ssoError = sso ? (SSO_ERRORS[sso] ?? SSO_ERRORS.failed) : null;
  return (
    <AuthCard
      brand={await brandFor(null)}
      title="Welcome back"
      lead="Sign in with your roll number to see your exams, practice and results."
      footnote="Can't sign in? Your exam administrator can reset your password."
    >
      <div className="space-y-5">
        {reset === "done" && <AuthNotice>Your password has been changed. Sign in with the new one.</AuthNotice>}
        {ssoError && <AuthError>{ssoError}</AuthError>}
        {ssoEnabled && (
          <>
            <a
              href={`/auth/sso${next ? `?next=${encodeURIComponent(next)}` : ""}`}
              className="flex h-12 w-full items-center justify-center rounded-control border border-line-strong text-[15px] font-medium text-ink transition-colors hover:bg-hover"
            >
              Sign in with your college account
            </a>
            <div className="flex items-center gap-4">
              <div className="h-px flex-1 bg-line" />
              <p className="text-[13px] text-ink-subtle">or</p>
              <div className="h-px flex-1 bg-line" />
            </div>
          </>
        )}
        <LoginForm next={next ?? ""} resetByEmail={passwordResetByEmail()} />
      </div>
    </AuthCard>
  );
}
