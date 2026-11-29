import "server-only";
import type { EditorLogo } from "@/components/branding/branding-editor";
import { brandingPath, logoURL } from "@/lib/branding";
import { gateway } from "@/lib/server/gateway";

type SettingsView = {
  app_name?: string | null;
  accent_color?: string | null;
  logos?: { id: string; position: number; alt_text: string }[] | null;
};

/** What the platform (an empty scope) or a college has saved, for its editor. Throws when the member may not read it. */
export async function brandingSettings(scope: string): Promise<{ name: string; color: string; logos: EditorLogo[] }> {
  const path = brandingPath(scope);
  if (!path) throw new Error("Unknown college.");
  const view = await gateway<SettingsView>(path);
  return {
    name: view.app_name ?? "",
    color: view.accent_color ?? "",
    logos: [...(view.logos ?? [])].sort((left, right) => left.position - right.position).map((logo) => ({ id: logo.id, url: logoURL(logo.id), alt: logo.alt_text })),
  };
}
