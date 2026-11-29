import type { Metadata } from "next";
import { Frame } from "@/components/site/landing-bits";
import { ReleaseList } from "./release-list";

export const metadata: Metadata = {
  title: "Changelog",
  description: "What's new in AetherCode: features, compiler updates and security fixes.",
  alternates: { canonical: "/changelog" },
};

export default function ChangelogPage() {
  return (
    <div className="relative">
      <Frame />
      <ReleaseList
        intro={
          <h1 className="heading text-[2.8rem] leading-[1.04] sm:text-[4rem]">
            <span className="block text-ink">Changelog.</span>
            <span className="block text-ink-subtle">What changed, and when.</span>
          </h1>
        }
      />
    </div>
  );
}
