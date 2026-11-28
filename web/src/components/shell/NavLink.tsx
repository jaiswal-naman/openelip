"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import styles from "./header.module.css";

/**
 * A sidebar entry that says which page is open, to the eye (a white fill) and to screen readers (aria-current). `trailing` is
 * the count or the live dot at the right edge.
 */
export function NavLink({ href, icon, trailing, children }: { href: string; icon?: ReactNode; trailing?: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <li>
      <Link href={href} className={styles.link} aria-current={isCurrent ? "page" : undefined}>
        {icon}
        <span>{children}</span>
        {trailing}
      </Link>
    </li>
  );
}
