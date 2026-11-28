import Link from "next/link";
import styles from "./matchDetail.module.css";

/** The breadcrumb over a page (design `.crumb`): links, then where the person is, which is plain text with aria-current. */
export function Crumbs({ trail, here }: { trail: { href: string; label: string }[]; here: string }) {
  return (
    <nav aria-label="Breadcrumb" className={styles.crumb}>
      <ol>
        {trail.map((step) => (
          <li key={step.href}>
            <Link href={step.href}>{step.label}</Link>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li aria-current="page">{here}</li>
      </ol>
    </nav>
  );
}
