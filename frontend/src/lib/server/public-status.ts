import "server-only";
import type { ServiceHealth } from "@/lib/client/realtime-protocol";
import { gatewayURL } from "@/lib/server/config";

/**
 * Each service's health from the gateway's public route (ADR-0095). `null`
 * when the operator has not turned the route on, or the gateway did not answer.
 */
export async function publicServices(): Promise<ServiceHealth[] | null> {
  try {
    const response = await fetch(`${gatewayURL()}/api/status`, { cache: "no-store", signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const body = (await response.json()) as { services?: ServiceHealth[] };
    return Array.isArray(body.services) ? body.services : null;
  } catch {
    return null;
  }
}
