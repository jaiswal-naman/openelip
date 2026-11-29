import type { ReactNode } from "react";
import styles from "./footer.module.css";

/** The footer line a page writes itself (Today adds where its answers come from before the independence statement). */
export function FootLine({ children }: { children: ReactNode }) {
  return (
    <footer className={styles.footer}>
      <p>{children}</p>
    </footer>
  );
}
