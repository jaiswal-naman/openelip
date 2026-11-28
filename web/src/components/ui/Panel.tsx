import Link from "next/link";
import { type CSSProperties, type ReactNode, useId } from "react";
import { ArrowRightGlyph } from "../icons/design";
import kit from "./kit.module.css";

export type PanelProps = {
  /** The panel's title; it names the region for screen readers too. */
  title: ReactNode;
  /** One muted line under the title. */
  sub?: ReactNode;
  /** A link at the right of the head ("All matches →"). */
  action?: { href: string; label: string };
  /** Anything else at the right of the head, such as a count badge. Shown after `action`. */
  aside?: ReactNode;
  /** The tighter padding of the design's `.pn.slim`. */
  slim?: boolean;
  /** Rise-in delay in ms, for a 50-60ms stagger between panels. */
  delay?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

/** A hairline panel (design .pn): a section with a title, an optional sub line and link, and its content. It rises in once. */
export function Panel({ title, sub, action, aside, slim, delay = 0, className, style, children }: PanelProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={`${kit.panel} ${slim ? kit.slim : ""} rise ${className ?? ""}`}
      style={{ ...style, ["--rise-delay" as string]: `${delay}ms` }}
    >
      <div className={kit.panelHead}>
        <h2 className={kit.panelTitle}>
          <span id={id}>{title}</span>
          {sub && <small className={kit.panelSub}>{sub}</small>}
        </h2>
        {action && (
          <Link href={action.href} className={kit.panelLink}>
            {action.label} <ArrowRightGlyph />
          </Link>
        )}
        {aside}
      </div>
      {children}
    </section>
  );
}
