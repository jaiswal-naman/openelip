import type { ReactNode } from "react";

/** The board's own line icons (design 08-applications-board), drawn like components/icons/design.tsx. Decorative only. */
function Ic({ size = 16, className, children }: { size?: number; className?: string; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

export const BoardGlyph = (p: { size?: number; className?: string }) => (
  <Ic {...p}>
    <rect x="3.5" y="4.5" width="5" height="15" rx="1.5" />
    <rect x="10" y="4.5" width="5" height="10" rx="1.5" />
    <rect x="16.5" y="4.5" width="4" height="7" rx="1.5" />
  </Ic>
);

export const ListGlyph = (p: { size?: number; className?: string }) => (
  <Ic {...p}>
    <path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01" />
  </Ic>
);

export const ClockGlyph = (p: { size?: number; className?: string }) => (
  <Ic {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l2.5 2" />
  </Ic>
);

export const SparkleGlyph = (p: { size?: number; className?: string }) => (
  <Ic {...p}>
    <path d="M11 4l1.7 4.8 4.8 1.7-4.8 1.7L11 17l-1.7-4.8-4.8-1.7 4.8-1.7z" />
  </Ic>
);
