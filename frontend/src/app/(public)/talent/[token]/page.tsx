import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { card } from "@/app/admin/_dashboard/blocks";
import { gateway, GatewayError } from "@/lib/server/gateway";
import { cn, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Talent card" };

type TalentCardClaims = {
  display_name?: string;
  college?: string;
  department?: string;
  roll_number?: string;
  issued_at?: string;
  expires_at?: string;
  metrics?: Record<string, unknown>;
};

export default async function TalentCardVerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!token || token.length < 8) notFound();

  let claims: TalentCardClaims;
  try {
    claims = await gateway<TalentCardClaims>(`/analytics/v1/public/talent-cards/${encodeURIComponent(token)}`, {
      anonymous: true,
    });
  } catch (error) {
    if (error instanceof GatewayError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }

  const facts = [
    ["College", claims.college],
    ["Department", claims.department],
    ["Roll number", claims.roll_number],
    ["Issued", claims.issued_at && formatDateTime(claims.issued_at)],
    ["Expires", claims.expires_at && formatDateTime(claims.expires_at)],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 py-16">
      <header>
        <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Talent card</h1>
        <p className="text-[13px] text-ink-muted">A verified claim from AetherCode. Check the expiry before relying on it.</p>
      </header>
      <section aria-label="Claim" className={cn(card, "overflow-hidden")}>
        <p className="px-6 py-5 text-[26px] font-semibold tracking-[-0.025em] text-ink [overflow-wrap:anywhere]">{claims.display_name || "Student"}</p>
        <dl className="divide-y divide-line border-t border-line">
          {facts.map(([label, value]) => (
            <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 px-6 py-3">
              <dt className="text-[12.5px] text-ink-muted">{label}</dt>
              <dd className="text-sm text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
