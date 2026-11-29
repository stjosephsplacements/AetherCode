import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { AuthCard } from "@/components/site/auth-card";
import { AuthNotice } from "@/components/site/auth-fields";
import { passwordResetByEmail } from "@/lib/auth-paths";
import { requireViewer } from "@/lib/server/session";
import { PASSWORD_COOKIE } from "@/lib/server/tokens";
import { homeFor } from "@/lib/viewer";
import { ChangePasswordForm } from "./form";

export const metadata: Metadata = { title: "Change password", robots: { index: false, follow: false } };

export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const viewer = await requireViewer();
  const required = Boolean((await cookies()).get(PASSWORD_COOKIE));
  const { next } = await searchParams;
  const title = required ? "Choose your password" : "Change password";
  const lead = required
    ? "Your college gave you a temporary password. Replace it with one only you know."
    : "At least 12 characters. You stay signed in on this device.";
  const emailReset = passwordResetByEmail();

  return (
    <AuthCard
      title={title}
      lead={lead}
      back={required ? null : { href: homeFor(viewer), label: "Back" }}
      footnote={
        required ? (
          "After you save, we take you to your home screen."
        ) : emailReset ? (
          <>
            Forgot the current one?{" "}
            <Link href="/auth/forgot-password" className="text-brand underline-offset-2 hover:underline">
              Reset it by email
            </Link>
            .
          </>
        ) : (
          "Forgot the current one? Ask your exam administrator to reset it."
        )
      }
    >
      {required && <AuthNotice className="mb-6 border-brand/40 bg-brand-soft">You must set a new password before you can open exams or the console.</AuthNotice>}
      <ChangePasswordForm required={required} next={next ?? ""} />
    </AuthCard>
  );
}
