/**
 * The six parts of Settings (design 26-settings), in order. Each is one card on the right of the section list; the address
 * names the card shown (`?section=`), so a link from an email, the back button and a reload all land on the same card. The
 * design's hash anchors (`#s-delete` from the Trust page) name the same cards.
 */
export const SECTIONS = [
  { id: "ai", title: "AI processing" },
  { id: "brief", title: "Morning brief" },
  { id: "intro", title: "Introductions" },
  { id: "auto", title: "Autonomy" },
  { id: "export", title: "Export your data" },
  { id: "delete", title: "Delete your account" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

// Older addresses of the parts, kept working: sign-in returns to ?section=privacy, emails link ?section=brief, and so on.
const ALIASES: Record<string, SectionId> = {
  ai: "ai",
  privacy: "ai",
  brief: "brief",
  intro: "intro",
  introductions: "intro",
  auto: "auto",
  autonomy: "auto",
  export: "export",
  delete: "delete",
  account: "delete",
};

/** The card an address asks for: `?section=` first, then a design hash such as `#s-delete`; AI processing otherwise. */
export function sectionFrom(section: string | null | undefined, hash?: string | null): SectionId {
  if (section && ALIASES[section]) return ALIASES[section];
  const fromHash = hash?.replace(/^#/, "").replace(/^s-/, "");
  if (fromHash && ALIASES[fromHash]) return ALIASES[fromHash];
  return "ai";
}

export const sectionNumber = (id: SectionId) => String(SECTIONS.findIndex((item) => item.id === id) + 1).padStart(2, "0");
