import Link from "next/link";
import type { ReactNode } from "react";
import { type ButtonSize, buttonClass, type ButtonVariant } from "./buttonStyles";

/** A link to another page of this app that looks like a button. */
export function LinkButton({
  href,
  variant,
  size,
  label,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** A fuller accessible name, when the visible words need their object ("Review packet for Chime"); it starts with them. */
  label?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size)} aria-label={label}>
      {children}
    </Link>
  );
}
