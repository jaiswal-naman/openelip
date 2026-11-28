import type { ReactNode } from "react";
import kit from "./kit.module.css";

export type TimelineItem = { key: string; tone?: "ok" | "bad"; children: ReactNode };

/** A vertical timeline (design .timeline / .tl): a rail with a ring per event, filled green when done, red when it failed. */
export function Timeline({ label, items }: { label: string; items: TimelineItem[] }) {
  return (
    <ol className={kit.timeline} aria-label={label}>
      {items.map((item) => (
        <li key={item.key} className={kit.tl} data-tone={item.tone}>
          {item.children}
        </li>
      ))}
    </ol>
  );
}
