import { logoFor } from "@/lib/server/branding";
import { gatewayURL } from "@/lib/server/config";

// An SVG is served sandboxed, so opening it directly cannot run script.
const SAFE_HEADERS = {
  "x-content-type-options": "nosniff",
  "content-security-policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'",
};
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

/** An uploaded logo (ADR-0059). Public, as the sign-in page shows it. */
async function uploaded(id: string): Promise<Response> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const upstream = await fetch(`${gatewayURL()}/api/tenant/v1/branding/logos/${id}`, { cache: "no-store", redirect: "manual" }).catch(() => null);
  if (!upstream) return new Response(null, { status: 502 });
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !LOGO_TYPES.includes(type)) return new Response(null, { status: upstream.status === 429 ? 429 : 404 });
  // A logo never changes under its ID.
  return new Response(upstream.body, { headers: { ...SAFE_HEADERS, "content-type": type, "cache-control": "public, max-age=86400" } });
}

/**
 * A logo: an uploaded one by ID, or one from the operator's branding file
 * (ADR-0045), chosen by configured name and never by a name in the request.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  if (id !== null) return uploaded(id);
  const index = Number(params.get("n") ?? 0);
  const logo = Number.isInteger(index) && index >= 0 && index < 5 ? await logoFor(params.get("tenant"), index) : null;
  if (!logo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(logo.data), {
    headers: {
      ...SAFE_HEADERS,
      "content-type": logo.type,
      "cache-control": "private, max-age=300",
    },
  });
}
