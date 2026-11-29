import type { ReactNode } from "react";
import kit from "./kit.module.css";

export type TagTone = "neutral" | "ok" | "bad" | "accent" | "warn";

/**
 * A slim tag (design .tag): neutral grey, ok green (.g), bad red (.r), accent indigo (.i; silver in dark), warn amber. When
 * the tag is a status, pass an icon too so colour is never the only signal (or use <Pill>, which always has one).
 */
export function Tag({ tone = "neutral", icon, children }: { tone?: TagTone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={kit.tag} data-tone={tone === "neutral" ? undefined : tone}>
      {icon}
      {children}
    </span>
  );
}

/** The small count badge at a panel's head (design .n): red while something waits, green when all is clear. */
export function CountBadge({ tone = "bad", children }: { tone?: "bad" | "ok"; children: ReactNode }) {
  return (
    <span className={kit.count} data-tone={tone === "ok" ? "ok" : undefined}>
      {children}
    </span>
  );
}
