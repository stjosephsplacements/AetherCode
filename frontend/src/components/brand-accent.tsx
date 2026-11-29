import { accentStyle, usableAccent } from "@/lib/branding";

/**
 * The brand's accent for the whole page while this is mounted. It is set on the
 * document, not on a wrapper, so dialogs and menus (rendered at the end of
 * <body>) carry it too. Only a validated #rrggbb value reaches the stylesheet.
 */
export function BrandAccent({ color }: { color: string | null | undefined }) {
  if (!color || !usableAccent(color)) return null;
  const rules = Object.entries(accentStyle(color))
    .map(([name, value]) => `${name}:${value}`)
    .join(";");
  // Three :root selectors outrank the theme's own rules in globals.css.
  return <style>{`:root:root:root{${rules}}`}</style>;
}
