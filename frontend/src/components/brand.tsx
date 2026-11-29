import Image from "next/image";
import { cn } from "@/lib/utils";

/** The platform's own mark and name. It is permanent: no branding replaces it (ADR-0098). */
export function Brand({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image src="/4.png" alt="" width={size} height={size} priority className="logo-light block shrink-0 object-contain" />
      <Image src="/3.png" alt="" width={size} height={size} priority className="logo-dark block shrink-0 object-contain" />
      <span className="text-[15px] font-semibold leading-none tracking-[-0.01em] text-ink">AetherCode</span>
    </span>
  );
}
