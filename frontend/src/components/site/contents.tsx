"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** A document's table of contents, marking the section being read. */
export function Contents({ sections }: { sections: { id: string; title: string }[] }) {
  const [active, setActive] = useState(sections[0]?.id);
  const ids = sections.map((section) => section.id).join(" ");

  useEffect(() => {
    // The section being read is the last one whose top has passed a line a third of the way down.
    const update = () => {
      const line = window.innerHeight / 3;
      const all = ids.split(" ");
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const passed = all.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line);
      setActive(atEnd ? all.at(-1) : (passed.at(-1) ?? all[0]));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ids]);

  return (
    <ol className="mt-4 border-l border-line">
      {sections.map((section) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            aria-current={active === section.id ? "location" : undefined}
            className={cn(
              "-ml-px block border-l py-2 pl-4 text-[14px] leading-snug transition-colors",
              active === section.id ? "border-brand text-ink" : "border-transparent text-ink-subtle hover:text-ink",
            )}
          >
            {section.title}
          </a>
        </li>
      ))}
    </ol>
  );
}
