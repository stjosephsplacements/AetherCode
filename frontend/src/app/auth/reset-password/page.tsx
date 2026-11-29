import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard, ResetUnavailable } from "@/components/site/auth-card";
import { passwordResetByEmail } from "@/lib/auth-paths";
import { AuthError } from "@/components/site/auth-fields";
import { ResetForm } from "./form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthCard title="Choose a new password" back={{ href: "/login", label: "Sign in" }} lead="This link works once. Saving ends your sign-ins elsewhere.">
      {!passwordResetByEmail() ? (
        <ResetUnavailable />
      ) : token ? (
        <ResetForm token={token} />
      ) : (
        <AuthError>
          This link is incomplete. Open the link from your email again, or{" "}
          <Link href="/auth/forgot-password" className="underline">ask for a new one</Link>.
        </AuthError>
      )}
    </AuthCard>
  );
}
