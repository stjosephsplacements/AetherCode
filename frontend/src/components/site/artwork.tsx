import Image from "next/image";
import { ARTWORK, type ArtworkSlot } from "@/assets/cinematic";
import { cn } from "@/lib/utils";

// Feathers all four edges, so a picture never shows as a rectangle on the page.
const FEATHER =
  "[mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,black_7%,black_93%,transparent),linear-gradient(to_bottom,transparent,black_8%,black_90%,transparent)]";

/**
 * One slot's picture, edge-feathered. Decorative: it fills the box that
 * `className` sizes or positions.
 */
export function Artwork({
  slot,
  priority,
  contain,
  className,
  imageClassName,
}: {
  slot: ArtworkSlot;
  priority?: boolean;
  /** Show the whole picture inside the box instead of filling it. */
  contain?: boolean;
  className?: string;
  imageClassName?: string;
}) {
  return (
    <div aria-hidden className={cn("pointer-events-none relative overflow-hidden", FEATHER, className)}>
      <Image
        src={ARTWORK[slot]}
        alt=""
        fill
        // Already compressed WebP: re-encoding turns the fine dots into blocks.
        unoptimized
        preload={priority}
        // The blurred stand-in fills the whole box, which shows as side bars around a contained picture.
        placeholder={contain ? "empty" : "blur"}
        className={cn(contain ? "object-contain" : "object-cover", imageClassName)}
      />
    </div>
  );
}

/**
 * A heading composed with its picture. Wide screens lay the words over the
 * picture's black side (`words`); phones show the picture, then the words.
 */
export function Scene({ slot, words, priority, children }: { slot: ArtworkSlot; words: "left" | "right"; priority?: boolean; children: React.ReactNode }) {
  const left = words === "left";
  return (
    <div className="relative isolate mx-auto max-w-6xl lg:-mb-10 lg:-mt-10 lg:flex lg:aspect-[2/1] lg:items-center">
      <Artwork
        slot={slot}
        priority={priority}
        // A square on phones crops to the side the picture sits on, which centres it.
        className="-z-10 aspect-square sm:aspect-video lg:absolute! lg:inset-0 lg:aspect-auto"
        imageClassName={left ? "object-right" : "object-left"}
      />
      <div className={cn("relative z-10 px-6", left ? "lg:w-[52%]" : "lg:ml-auto lg:w-[52%]")}>{children}</div>
    </div>
  );
}
