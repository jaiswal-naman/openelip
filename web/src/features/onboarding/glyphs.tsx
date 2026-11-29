import type { ReactNode } from "react";

/**
 * The line icons the onboarding screens and the setup page draw (design `.ic`, 24px grid, 1.7px stroke). Decorative: every
 * use sits beside text or inside a control with a name.
 */
type Props = { size?: number; className?: string };

function Ic({ size = 16, className, children, strokeWidth = 1.7 }: Props & { children: ReactNode; strokeWidth?: number }) {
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
      className={className}
    >
      {children}
    </svg>
  );
}

export const ArrowLeftGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Ic>
);

export const KeyGlyph = (p: Props) => (
  <Ic {...p}>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l8.5-8.5M16.5 6.5l2.5 2.5M14 9l2 2" />
  </Ic>
);

export const UploadFileGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M12 17v-6M9.5 13.5L12 11l2.5 2.5" />
  </Ic>
);

export const UploadGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2}>
    <path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14" />
  </Ic>
);

export const DocumentGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4M9 12.5h6M9 16h6" />
  </Ic>
);

export const PageGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4" />
  </Ic>
);

export const ShieldGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </Ic>
);

export const PenGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2.2}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </Ic>
);

export const CrossGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2.2}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Ic>
);

export const DoubleCheckGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2}>
    <path d="M3 12.5l4 4L15 8.5M10 16.5l1 1L21 7.5" />
  </Ic>
);

export const PlusGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2}>
    <path d="M12 5v14M5 12h14" />
  </Ic>
);

/** The shield without the check, beside the constraint and preference cards. */
export const ShieldPlainGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z" />
  </Ic>
);

export const RankGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M4 18h4V11H4zM10 18h4V6h-4zM16 18h4v-9h-4z" />
  </Ic>
);

export const GlobeGlyph = (p: Props) => (
  <Ic {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z" />
  </Ic>
);

export const SparkleGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M11 4l1.7 4.8 4.8 1.7-4.8 1.7L11 17l-1.7-4.8-4.8-1.7 4.8-1.7z" />
  </Ic>
);

/** The provider marks of the setup page: drawn shapes, not the companies' logos. */
export const OpenAiMark = () => (
  <Ic strokeWidth={1.9}>
    <path d="M12 3.5l7.4 4.25v8.5L12 20.5l-7.4-4.25v-8.5zM12 3.5v8.5M12 12l7.4 4.25M12 12l-7.4 4.25" />
  </Ic>
);

export const AnthropicMark = () => (
  <Ic strokeWidth={1.9}>
    <path d="M5 19.5L10.5 4.5h3L19 19.5M7.6 13.5h8.8" />
  </Ic>
);
