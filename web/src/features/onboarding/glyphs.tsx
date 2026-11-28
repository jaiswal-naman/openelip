import type { ReactNode } from "react";

/**
 * Line icons the onboarding steps 5–7 and the setup page draw (design `.ic`, 24px grid, 1.7px stroke). Kept here rather than
 * in components/icons so this lane adds no shared file. Every use sits beside text or inside a control with a name.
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

export const PlusGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2}>
    <path d="M12 5v14M5 12h14" />
  </Ic>
);

export const ShieldGlyph = (p: Props) => (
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

export const KeyGlyph = (p: Props) => (
  <Ic {...p}>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l8.5-8.5M16 7l2.5 2.5M14 9l2 2" />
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
