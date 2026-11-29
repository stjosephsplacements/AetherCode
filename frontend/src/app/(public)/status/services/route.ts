import { publicServices } from "@/lib/server/public-status";

/** The status page's live per-service list; empty-handed where the operator keeps it private. */
export async function GET() {
  return Response.json({ services: await publicServices() }, { headers: { "cache-control": "no-store" } });
}
