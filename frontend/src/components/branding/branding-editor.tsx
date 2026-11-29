"use client";

import { X } from "@phosphor-icons/react/ssr";
import { useActionState, useState } from "react";
import { ConfirmDelete } from "@/components/staff/confirm-delete";
import { type ActionState, Field, FileInput, FormMessage, SubmitButton, TextInput, initialActionState, ActionForm } from "@/components/staff/form";
import { LogoReorderButtons, LogoReorderScope } from "@/components/staff/logo-reorder";
import { Button } from "@/components/ui/button";
import { ACCENT_PRESETS, MAX_LOGOS, usableAccent } from "@/lib/branding";
import type { Brand as CollegeBrand } from "@/lib/server/branding";
import { cn } from "@/lib/utils";
import { deleteLogo, reorderLogos, saveBranding, uploadLogo } from "./actions";
import { BrandPreview } from "./brand-preview";

export type EditorLogo = { id: string; url: string; alt: string };

const card = "flex min-w-0 flex-col rounded-panel border border-line bg-surface p-6";

/**
 * One brand's settings under a live preview (ADR-0059). `scope` is the college,
 * or empty for the platform; `fallback` is what shows wherever this brand is
 * left empty.
 */
export function BrandingEditor({
  scope,
  name,
  color,
  logos,
  fallback,
}: {
  scope: string;
  name: string;
  color: string;
  logos: EditorLogo[];
  fallback: CollegeBrand;
}) {
  const [draftName, setName] = useState(name);
  const [draftColor, setColor] = useState(color);
  // Controlled fields, so a save keeps what was typed rather than resetting the form.
  const [saved, save] = useActionState<ActionState, FormData>(saveBranding.bind(null, scope), initialActionState);
  const typed = draftColor.trim();
  const unreadable = typed !== "" && !usableAccent(typed);
  const preview: CollegeBrand = {
    name: draftName.trim() || fallback.name,
    color: typed && !unreadable ? typed.toLowerCase() : typed ? null : fallback.color,
    logoURLs: logos.length ? logos.map((logo) => logo.url) : fallback.logoURLs,
  };

  return (
    <div className="@container flex min-w-0 flex-col gap-3">
      <section aria-labelledby="brand-preview" className={card}>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="brand-preview" className="text-[15px] font-semibold text-ink">Preview</h2>
          <p className="text-[12.5px] text-ink-muted">Changes show here before you save.</p>
        </div>
        <BrandPreview brand={preview} />
      </section>

      <div className="grid gap-3 @3xl:grid-cols-2">
        <section className={card} aria-labelledby="brand-identity">
          <h2 id="brand-identity" className="text-[15px] font-semibold text-ink">Name and colour</h2>
          <p className="mt-1 text-[13px] text-ink-muted">Shown in the centre of the top bar. AetherCode always stays at the top left.{scope ? " Anything left empty uses the platform's." : ""}</p>
          <form action={save} className="mt-5 flex flex-1 flex-col gap-5">
            <Field label="Institution name" htmlFor="app_name">
              <TextInput id="app_name" name="app_name" value={draftName} onChange={(event) => setName(event.target.value)} placeholder={fallback.name ?? "Your institution"} maxLength={60} />
            </Field>
            <Field label="Accent colour" htmlFor="accent_color" hint="A mid-tone, so it reads on both the light and the dark theme.">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  {ACCENT_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      aria-label={preset.label}
                      aria-pressed={typed.toLowerCase() === preset.value}
                      onClick={() => setColor(preset.value)}
                      className={cn("size-9 shrink-0 rounded-pill border border-line-strong transition-transform hover:scale-110", typed.toLowerCase() === preset.value && "ring-2 ring-ink ring-offset-2 ring-offset-surface")}
                      style={{ background: preset.value }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <TextInput id="accent_color" name="accent_color" value={draftColor} onChange={(event) => setColor(event.target.value)} placeholder="#336699" maxLength={7} spellCheck={false} aria-invalid={unreadable} className="w-36 font-mono" />
                  {typed && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setColor("")}>
                      <X />
                      Clear
                    </Button>
                  )}
                </div>
              </div>
            </Field>
            {unreadable && <p role="alert" className="text-[13px] text-danger">Use a #rrggbb colour that is neither very light nor very dark.</p>}
            <div className="mt-auto space-y-3 border-t border-line pt-5">
              <FormMessage state={saved} />
              <SubmitButton>Save changes</SubmitButton>
            </div>
          </form>
        </section>

        <section className={card} aria-labelledby="brand-logos">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="brand-logos" className="text-[15px] font-semibold text-ink">Logos</h2>
            <p className="font-mono text-[12px] tabular-nums text-ink-subtle">{logos.length}/{MAX_LOGOS}</p>
          </div>
          <p className="mt-1 text-[13px] text-ink-muted">Shown before the name, in this order. PNG, JPEG, WebP or SVG, up to 1 MB each.</p>
          <div className="mb-5 mt-5">
            {logos.length === 0 && (
              <p className="grid min-h-24 place-items-center rounded-surface border border-dashed border-line-strong px-4 py-5 text-center text-[13px] text-ink-muted">
                {fallback.logoURLs.length ? "No logos here, so the platform's logos are shown." : "No logos yet."}
              </p>
            )}
            <LogoReorderScope logoIds={logos.map((logo) => logo.id)} reorder={reorderLogos.bind(null, scope)}>
              <ul className="space-y-2">
                {logos.map((logo, index) => (
                  <li key={logo.id} className="flex flex-wrap items-center gap-3 rounded-surface border border-line p-3">
                    {/* An operator's own file: a plain img, no optimiser. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={logo.url} alt="" className="size-12 shrink-0 rounded-control bg-canvas object-contain p-1" />
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">{logo.alt || `Logo ${index + 1}`}</span>
                    <LogoReorderButtons index={index} />
                    <ConfirmDelete
                      label="Remove"
                      title={`Remove ${logo.alt || `logo ${index + 1}`}?`}
                      description="It stops showing at once. To bring it back, upload the file again."
                      askReason={false}
                      onConfirm={async () => {
                        const form = new FormData();
                        form.set("logo_id", logo.id);
                        return deleteLogo(scope, initialActionState, form);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </LogoReorderScope>
          </div>
          {logos.length < MAX_LOGOS && (
            <ActionForm action={uploadLogo.bind(null, scope)} submitLabel="Upload logo" submitVariant="secondary" className="mt-auto border-t border-line pt-5">
              <Field label="Logo file" htmlFor="logo">
                <FileInput id="logo" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" required />
              </Field>
              <Field label="Description" htmlFor="alt_text" hint="For people who cannot see the image.">
                <TextInput id="alt_text" name="alt_text" placeholder="College crest" maxLength={200} />
              </Field>
            </ActionForm>
          )}
        </section>
      </div>
    </div>
  );
}
