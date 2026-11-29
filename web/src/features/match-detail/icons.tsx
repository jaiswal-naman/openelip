import type { ReactNode } from "react";

/**
 * The line icons the match and tailor screens draw (design 04-match-detail and 05-tailor-resume, `.ic`). Decorative: each
 * sits beside words or inside a control that has an accessible name.
 */
function Ic({ children, size = 14 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const SendIcon = () => (
  <Ic>
    <path d="M20.5 3.5L10 14" />
    <path d="M20.5 3.5l-6.5 17-4-6.5-6.5-4z" />
  </Ic>
);
export const DocCheckIcon = () => (
  <Ic>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M9 13l2 2 4-4" />
  </Ic>
);
export const DocIcon = () => (
  <Ic>
    <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
    <path d="M14 3.5V8h4" />
  </Ic>
);
export const ExternalIcon = () => (
  <Ic>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
  </Ic>
);
export const BookmarkIcon = () => (
  <Ic>
    <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" />
  </Ic>
);
export const CrossIcon = () => (
  <Ic>
    <path d="M6 6l12 12M18 6L6 18" />
  </Ic>
);
export const CheckIcon = () => (
  <Ic>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Ic>
);
export const ChevronRightIcon = () => (
  <Ic>
    <path d="M9 6l6 6-6 6" />
  </Ic>
);
export const ChevronLeftIcon = () => (
  <Ic>
    <path d="M15 6l-6 6 6 6" />
  </Ic>
);
export const ArrowIcon = () => (
  <Ic size={13}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Ic>
);
export const HomeIcon = () => (
  <Ic size={15}>
    <path d="M4 11l8-6 8 6v8.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
  </Ic>
);
export const PayIcon = () => (
  <Ic size={15}>
    <rect x="3.5" y="6.5" width="17" height="11" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
  </Ic>
);
export const ListIcon = () => (
  <Ic size={15}>
    <path d="M4 6h16M4 12h16M4 18h10" />
  </Ic>
);
export const PinIcon = () => (
  <Ic size={15}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Ic>
);
export const QuestionIcon = () => (
  <Ic size={13}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.8 9.6a2.3 2.3 0 0 1 4.4.9c0 1.6-2.2 2-2.2 3.3M12 16.6v.1" />
  </Ic>
);
export const DownloadIcon = () => (
  <Ic size={15}>
    <path d="M12 4v11M7 10l5 5 5-5M5 19.5h14" />
  </Ic>
);
export const SparkIcon = () => (
  <Ic>
    <path d="M11 4l1.7 4.8 4.8 1.7-4.8 1.7L11 17l-1.7-4.8-4.8-1.7 4.8-1.7z" />
  </Ic>
);
