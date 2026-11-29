import Link from "next/link";
import type { ReactNode } from "react";
import kit from "./kit.module.css";

/** A citation chip (design .cite): "Record 5", "Decision 1". A link when it can open what it cites. */
export function Cite({ href, label, children }: { href?: string; label?: string; children: ReactNode }) {
  if (href === undefined) {
    return (
      <span className={kit.cite} aria-label={label}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={kit.cite} aria-label={label}>
      {children}
    </Link>
  );
}
