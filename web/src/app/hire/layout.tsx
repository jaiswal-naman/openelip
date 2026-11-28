import type { Metadata } from "next";
import type { ReactNode } from "react";
import { HiringShell } from "@/features/hiring/HiringShell";

export const metadata: Metadata = { title: "Hiring desk" };

/** The hiring desk frame. Each page checks who may see it (guardHiringPage); the frame holds the column, the sub-nav and the pause badge. */
export default function HireLayout({ children }: { children: ReactNode }) {
  return <HiringShell>{children}</HiringShell>;
}
