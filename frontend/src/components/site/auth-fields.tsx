"use client";

import { ArrowFatLineUp, CircleNotch, Eye, EyeSlash, WarningCircle } from "@phosphor-icons/react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export const authFieldClass =
  "h-12 w-full rounded-control border border-line-strong bg-surface px-4 text-[15px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-subtle hover:border-ink-subtle focus:border-brand focus:ring-4 focus:ring-brand/20";

export const authLabelClass = "block text-[14px] font-medium text-ink";

/** A password box with a show/hide button and a Caps Lock warning. */
export function PasswordInput({ className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const readCapsLock = (event: React.KeyboardEvent<HTMLInputElement>) => setCapsLock(event.getModifierState?.("CapsLock") ?? false);
  return (
    <div>
      <div className="relative">
        <input
          {...props}
          type={shown ? "text" : "password"}
          onKeyDown={readCapsLock}
          onKeyUp={readCapsLock}
          onBlur={() => setCapsLock(false)}
          className={cn(authFieldClass, "pr-12", className)}
        />
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-control text-ink-subtle transition-colors hover:bg-hover hover:text-ink"
        >
          {shown ? <EyeSlash aria-hidden className="size-[18px]" /> : <Eye aria-hidden className="size-[18px]" />}
        </button>
      </div>
      {capsLock && (
        <p role="status" className="mt-2 flex items-center gap-1.5 text-[13px] text-warning">
          <ArrowFatLineUp aria-hidden className="size-3.5" /> Caps Lock is on
        </p>
      )}
    </div>
  );
}

export function AuthError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-control border border-danger/60 bg-danger-soft px-3.5 py-3 text-[14px] leading-snug text-danger">
      <WarningCircle aria-hidden className="mt-px size-[18px] shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function AuthNotice({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p role="status" className={cn("rounded-control border border-line-strong bg-surface px-4 py-3.5 text-[14px] leading-relaxed text-ink", className)}>
      {children}
    </p>
  );
}

/** The form's one action; spins and locks while the server answers. */
export function AuthSubmit({ pending, busy, children }: { pending: boolean; busy: string; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-control bg-ink text-[15px] font-medium text-canvas transition-opacity hover:opacity-85 disabled:opacity-60"
    >
      {pending && <CircleNotch aria-hidden className="size-4 animate-spin" />}
      {pending ? busy : children}
    </button>
  );
}
