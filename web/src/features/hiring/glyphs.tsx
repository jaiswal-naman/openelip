import type { ReactNode } from "react";

/** The hiring desk's own line icons from the design (20-22-hiring-*.dc.html), on the 24px grid of components/icons/design. */
function Ic({ size = 16, children, strokeWidth = 1.7 }: { size?: number; children: ReactNode; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const PlusGlyph = ({ size }: { size?: number }) => (
  <Ic size={size} strokeWidth={2}>
    <path d="M12 5v14M5 12h14" />
  </Ic>
);

export const BuildingGlyph = ({ size = 18 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M4 20.5h16M6 20.5V6.5l6-3 6 3v14" />
    <path d="M9.5 9.5h1M13.5 9.5h1M9.5 13h1M13.5 13h1M11 20.5v-3.5h2v3.5" />
  </Ic>
);

export const CheckSmallGlyph = () => (
  <Ic size={13} strokeWidth={2.2}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Ic>
);
