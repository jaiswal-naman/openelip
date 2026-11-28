import type { ReactNode } from "react";

/** The line icons the onboarding screens draw (design .ic, 24px grid). Decorative: each sits beside words or inside a named control. */
function Ic({ size = 16, strokeWidth = 1.7, children }: { size?: number; strokeWidth?: number; children: ReactNode }) {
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

type P = { size?: number };

export const ArrowLeftGlyph = ({ size }: P) => (
  <Ic size={size} strokeWidth={2}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Ic>
);

export const KeyGlyph = ({ size }: P) => (
  <Ic size={size}>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l8.5-8.5M16.5 6.5l2.5 2.5M14 9l2 2" />
  </Ic>
);

export const UploadFileGlyph = ({ size }: P) => (
  <Ic size={size}>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M12 17v-6M9.5 13.5L12 11l2.5 2.5" />
  </Ic>
);

export const UploadGlyph = ({ size }: P) => (
  <Ic size={size} strokeWidth={2}>
    <path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14" />
  </Ic>
);

export const DocumentGlyph = ({ size }: P) => (
  <Ic size={size}>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4M9 12.5h6M9 16h6" />
  </Ic>
);

export const PageGlyph = ({ size }: P) => (
  <Ic size={size}>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4" />
  </Ic>
);

export const ShieldGlyph = ({ size }: P) => (
  <Ic size={size}>
    <path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </Ic>
);

export const PenGlyph = ({ size }: P) => (
  <Ic size={size} strokeWidth={2.2}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </Ic>
);

export const CrossGlyph = ({ size }: P) => (
  <Ic size={size} strokeWidth={2.2}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Ic>
);

export const DoubleCheckGlyph = ({ size }: P) => (
  <Ic size={size} strokeWidth={2}>
    <path d="M3 12.5l4 4L15 8.5M10 16.5l1 1L21 7.5" />
  </Ic>
);
