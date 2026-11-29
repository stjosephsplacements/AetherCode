import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Band } from "@/components/site/band";
import { Closing } from "@/components/site/closing";
import { Community } from "@/components/site/community";
import { Engine } from "@/components/site/engine";
import { ExamDay } from "@/components/site/exam-day";
import { Faq } from "@/components/site/faq";
import { Features } from "@/components/site/features";
import { Hero } from "@/components/site/hero";
import { Frame, Rule } from "@/components/site/landing-bits";
import { Roles } from "@/components/site/roles";
import { Story } from "@/components/site/story";
import { Trust } from "@/components/site/trust";
import { Why } from "@/components/site/why";
import { requireViewer } from "@/lib/server/session";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/server/tokens";
import { homeFor } from "@/lib/viewer";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Landing() {
  // Signed in? The landing page is for visitors; go straight to work.
  const jar = await cookies();
  if (jar.get(ACCESS_COOKIE) || jar.get(REFRESH_COOKIE)) redirect(homeFor(await requireViewer()));

  return (
    // Every section sits in one centred frame, with a rule at each boundary.
    <div className="relative">
      <Frame />
      <Hero />
      <Why />
      <Rule />
      <Story />
      <Rule />
      <Band />
      <Rule />
      <Roles />
      <Rule />
      <Features />
      <Rule />
      <Community />
      <Rule />
      <Engine />
      <Rule />
      <Trust />
      <Rule />
      <ExamDay />
      <Rule />
      <Faq />
      <Rule />
      <Closing />
    </div>
  );
}
