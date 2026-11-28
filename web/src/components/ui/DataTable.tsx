import type { CSSProperties, ReactNode } from "react";
import kit from "./kit.module.css";

/**
 * A hairline table (design .tbl) inside a box that scrolls both ways (design .tblwrap): on a phone the table scrolls sideways
 * inside its panel, and with `maxHeight` it scrolls down inside the panel with the header held at the top. Write the
 * <thead> and <tbody> as children; the box is focusable so a keyboard can scroll it.
 */
export function DataTable({ label, maxHeight, children }: { label: string; maxHeight?: CSSProperties["maxHeight"]; children: ReactNode }) {
  return (
    // tabIndex: a scrolling region must be reachable by keyboard (axe scrollable-region-focusable)
    <div className={kit.tableWrap} style={{ maxHeight }} tabIndex={0} role="region" aria-label={label}>
      <table className={kit.table}>{children}</table>
    </div>
  );
}

export const tableClass = { wrap: kit.tableWrap, table: kit.table };
