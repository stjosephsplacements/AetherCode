import type { Metadata } from "next";
import { Frame } from "@/components/site/landing-bits";
import { SystemCheck } from "./system-check";

export const metadata: Metadata = {
  title: "System check",
  description: "Check your browser, connection and screen are ready for an AetherCode exam.",
  alternates: { canonical: "/system-check" },
};

export default function SystemCheckPage() {
  return (
    <div className="relative">
      <Frame />
      <SystemCheck
        intro={
          <>
            <h1 className="heading text-[2.8rem] leading-[1.04] sm:text-[4rem]">
              <span className="block text-ink">Ready for your exam?</span>
              <span className="block text-ink-subtle">Find out now.</span>
            </h1>
            <p className="mt-5 max-w-[46ch] text-[16px] leading-relaxed text-ink-muted">
              This checks the laptop and network you&apos;ll use. Run it in the lab, on exam day&apos;s Wi-Fi. It never asks for your
              camera or microphone.
            </p>
          </>
        }
      />
    </div>
  );
}
