import type { Metadata } from "next";
import { Frame } from "@/components/site/landing-bits";
import { HelpCenter } from "./help-center";

export const metadata: Metadata = {
  title: "Help center",
  description: "Answers about exams, Safe Exam Browser, supported languages and staff tasks on AetherCode.",
  alternates: { canonical: "/help" },
};

export default function PublicHelpPage() {
  return (
    <div className="relative">
      <Frame />
      <HelpCenter
        intro={
          <>
            <h1 className="heading text-[2.8rem] leading-[1.04] sm:text-[4rem]">
              <span className="block text-ink">How can we help?</span>
              <span className="block text-ink-subtle">Answers for exam day.</span>
            </h1>
            <p className="mt-5 max-w-[44ch] text-[16px] leading-relaxed text-ink-muted">What students and staff ask most, in plain words.</p>
          </>
        }
      />
    </div>
  );
}
