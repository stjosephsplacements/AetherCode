"use client";

import { useRealtime } from "@/lib/client/realtime";
import type { HealthMessage } from "@/lib/client/realtime-protocol";
import ServicesBoard from "./services-board";

/** Accept only a real health payload; emulator stubs and empty pages are treated as unknown. */
function asHealth(value: HealthMessage | null | undefined): HealthMessage | null {
  return value && Array.isArray(value.services) ? value : null;
}

/** The gateway's latest health snapshot: pushed over the socket, else the one the page rendered with. */
export function useServices(initial: HealthMessage | null): HealthMessage | null {
  const { health } = useRealtime();
  return asHealth(health) ?? asHealth(initial);
}

/** Compact board for dashboard expand panels. */
export function ServicesTable({ initial }: { initial: HealthMessage | null }) {
  return <ServicesBoard initial={initial} />;
}
