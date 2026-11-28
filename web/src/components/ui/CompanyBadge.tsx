import kit from "./kit.module.css";

export type CompanyBadgeProps = {
  /** The company's name: its first letter is the fallback, and the name is the image's alternative text. */
  name: string;
  /**
   * The company's own logo, served from this app's origin (design/DECISIONS.md 3: fetched server side, never from a third
   * party in the browser). The logo lane fills it; while it is absent the badge shows the initial.
   */
  logoUrl?: string;
  /** Hidden from screen readers when the name is written next to it, which is the usual case. */
  decorative?: boolean;
};

/** A company mark (design .lg): a 30px white circle with a hairline, holding the logo or the company's initial. */
export function CompanyBadge({ name, logoUrl, decorative = true }: CompanyBadgeProps) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span className={kit.badge} aria-hidden={decorative || undefined} role={decorative ? undefined : "img"} aria-label={decorative ? undefined : name}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- a same-origin 18px mark; next/image adds nothing here
        <img src={logoUrl} alt="" width={18} height={18} loading="lazy" decoding="async" />
      ) : (
        initial
      )}
    </span>
  );
}
