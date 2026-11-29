import Link from "next/link";
import type { ReactNode } from "react";
import kit from "./kit.module.css";

export type SegmentedItem = {
  href: string;
  label: ReactNode;
  /** A count in a small pill after the label; `countTone: "red"` for what needs the person. */
  count?: number;
  countTone?: "red";
  current?: boolean;
};

/**
 * The segmented control (design .seg) as links, so every view is a URL (FRONTEND_UI 2.2): the selected one is a white
 * segment with aria-current. On a phone it scrolls sideways instead of wrapping. For React Aria Tabs, give TabList
 * `segmentedClass.list` and each Tab `segmentedClass.item`; the selected tab is styled the same way.
 */
export function Segmented({ label, items }: { label: string; items: SegmentedItem[] }) {
  return (
    <nav aria-label={label} className={kit.seg}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} className={kit.segItem} aria-current={item.current ? "page" : undefined} scroll={false}>
          {item.label}
          {item.count !== undefined && (
            <em className={kit.segCount} data-tone={item.countTone}>
              {item.count}
            </em>
          )}
        </Link>
      ))}
    </nav>
  );
}

export const segmentedClass = { list: kit.seg, item: kit.segItem, count: kit.segCount };
