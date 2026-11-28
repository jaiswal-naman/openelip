"use client";

import { usePathname } from "next/navigation";
import { INDEPENDENCE_STATEMENT } from "@/lib/product";
import styles from "./footer.module.css";

/**
 * The footer line under every page (design .foot). Today writes its own line, which also says where its answers come from,
 * so the shared one steps aside there.
 */
export function SiteFooter() {
  const pathname = usePathname();
  if (pathname === "/app/today") return null;
  return (
    <footer className={styles.footer}>
      <p>{INDEPENDENCE_STATEMENT}</p>
    </footer>
  );
}
