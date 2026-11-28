import type { ReactNode } from "react";

/** The record screen's line icons (design 16-your-record), on the shared 24px grid. Decorative: each sits in a named control. */
function Ic({ size = 14, children, strokeWidth = 1.7 }: { size?: number; children: ReactNode; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export const PencilGlyph = ({ size }: { size?: number }) => (
  <Ic size={size}>
    <path d="M5 19l1-4 9.5-9.5 3 3L9 18z" />
  </Ic>
);

export const TrashGlyph = ({ size }: { size?: number }) => (
  <Ic size={size}>
    <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />
  </Ic>
);

export const CrossGlyph = ({ size = 12 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Ic>
);

export const PlusGlyph = ({ size = 15 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M12 5v14M5 12h14" />
  </Ic>
);

export const UploadGlyph = ({ size = 15 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M12 16V5M7 10l5-5 5 5M5 19h14" />
  </Ic>
);

export const DocGlyph = ({ size = 16 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4" />
  </Ic>
);

export const ChevronGlyph = ({ size = 15 }: { size?: number }) => (
  <Ic size={size}>
    <path d="M6 9l6 6 6-6" />
  </Ic>
);

export const TickGlyph = ({ size = 13 }: { size?: number }) => (
  <Ic size={size} strokeWidth={2.2}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Ic>
);
