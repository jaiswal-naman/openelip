import type { ReactNode } from "react";

/**
 * The redesign's own line icons, drawn on a 24px grid at a 1.7px stroke (design/scoutwell-handoff, `.ic`). They carry no
 * meaning alone: every use sits beside text or inside a control with an accessible name.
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

export const LogoMark = ({ size = 22 }: Props) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true" focusable="false">
    <rect x="3" y="3" width="18" height="18" rx="5.5" />
    <circle cx="12" cy="12" r="4.2" />
  </svg>
);

export const SearchGlyph = (p: Props) => (
  <Ic {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </Ic>
);

export const TodayGlyph = (p: Props) => (
  <Ic {...p}>
    <rect x="4" y="5" width="16" height="15" rx="2.5" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </Ic>
);

export const ApplicationsGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M20.5 3.5L10 14" />
    <path d="M20.5 3.5l-6.5 17-4-6.5-6.5-4z" />
  </Ic>
);

export const JobsGlyph = (p: Props) => (
  <Ic {...p}>
    <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
    <path d="M9 7.5v-2A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2" />
  </Ic>
);

export const RecordGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4M9 12.5h6M9 16h6" />
  </Ic>
);

export const AgentGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M11 4l1.7 4.8 4.8 1.7-4.8 1.7L11 17l-1.7-4.8-4.8-1.7 4.8-1.7z" />
  </Ic>
);

export const RunsGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M3 12h4l2.5-6 5 12 2.5-6h4" />
  </Ic>
);

export const RecorderGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M4 12a8 8 0 1 0 2.4-5.7" />
    <path d="M4 4.5V8h3.5" />
    <path d="M12 8v4l2.5 2" />
  </Ic>
);

export const RolesGlyph = (p: Props) => (
  <Ic {...p}>
    <rect x="5.5" y="5" width="13" height="16" rx="2" />
    <path d="M9 5V3.5h6V5M9 11h6M9 15h4" />
  </Ic>
);

export const AnswersGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M4.5 5.5h15v10h-9l-4 3.5v-3.5h-2z" />
  </Ic>
);

export const TeamGlyph = (p: Props) => (
  <Ic {...p}>
    <circle cx="9" cy="8.5" r="3.2" />
    <path d="M3 19.5c0-3.2 2.6-5.3 6-5.3s6 2.1 6 5.3" />
    <circle cx="17.2" cy="9.3" r="2.4" />
    <path d="M17 14.3c2.3.3 4 1.9 4 4.7" />
  </Ic>
);

export const CostsGlyph = (p: Props) => (
  <Ic {...p}>
    <rect x="4.5" y="3.5" width="15" height="17" rx="2" />
    <path d="M14.5 8.5h-3.2a1.6 1.6 0 0 0 0 3.2h1.4a1.6 1.6 0 0 1 0 3.2H9.5M12 7v10" />
  </Ic>
);

export const EvalsGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M9.5 3.5h5M10.5 3.5v5L5 19a1 1 0 0 0 .9 1.5h12.2A1 1 0 0 0 19 19l-5.5-10.5v-5" />
    <path d="M7.5 14.5h9" />
  </Ic>
);

export const TrustGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </Ic>
);

export const SettingsGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="12" r="2" />
    <circle cx="18" cy="17" r="2" />
  </Ic>
);

export const MoonGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </Ic>
);

export const SunGlyph = (p: Props) => (
  <Ic {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" />
  </Ic>
);

export const ArrowRightGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Ic>
);

export const ArrowUpGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2.2}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Ic>
);

export const CheckGlyph = (p: Props) => (
  <Ic {...p} strokeWidth={2.2}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Ic>
);

export const SparkGlyph = AgentGlyph;

export const MenuGlyph = (p: Props) => (
  <Ic {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Ic>
);
