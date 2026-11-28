/**
 * What the command bar can open, as plain data: the pages (named as the sidebar names them) and the matching rules. The
 * people's own data (jobs, matches, campaigns, applications, facts) is read in CommandBar.tsx with the app's queries.
 */

export type GroupId = "pages" | "jobs" | "matches" | "work" | "record" | "actions";

export const GROUP_LABELS: Record<GroupId, string> = {
  pages: "Pages",
  jobs: "Jobs",
  matches: "Matches",
  work: "Applications and campaigns",
  record: "Record facts",
  actions: "Actions",
};

export const GROUP_ORDER: GroupId[] = ["pages", "jobs", "matches", "work", "record", "actions"];

export type PageIcon =
  | "today"
  | "applications"
  | "jobs"
  | "record"
  | "agent"
  | "runs"
  | "recorder"
  | "roles"
  | "answers"
  | "team"
  | "costs"
  | "evals"
  | "trust"
  | "settings";

/** `section` is the sidebar group the page sits in, shown beside its name. `when` says who sees it, as the sidebar does. */
export type Page = { name: string; href: string; section: string; icon: PageIcon; keywords?: string; when: "always" | "signedIn" | "hiring" | "local" };

export const PAGES: Page[] = [
  { name: "Today", href: "/app/today", section: "Job search", icon: "today", keywords: "home brief matches", when: "signedIn" },
  { name: "Why not", href: "/app/today?view=why-not", section: "Today", icon: "today", keywords: "held back filtered withheld", when: "signedIn" },
  { name: "Applications", href: "/app/campaigns", section: "Job search", icon: "applications", keywords: "campaigns board", when: "signedIn" },
  { name: "Jobs", href: "/jobs", section: "Job search", icon: "jobs", keywords: "search openings", when: "always" },
  { name: "Your record", href: "/app/record", section: "Job search", icon: "record", keywords: "facts constraints preferences documents resume", when: "signedIn" },
  { name: "Agent", href: "/app/agent", section: "Agents", icon: "agent", keywords: "ask chat", when: "signedIn" },
  { name: "Agent runs", href: "/control/runs", section: "Agents", icon: "runs", when: "signedIn" },
  { name: "Flight recorder", href: "/control/recorder", section: "Agents", icon: "recorder", keywords: "trace log", when: "signedIn" },
  { name: "Roles", href: "/hire/roles", section: "Hiring", icon: "roles", when: "hiring" },
  { name: "New role", href: "/hire/roles/new", section: "Hiring", icon: "roles", when: "hiring" },
  { name: "Answers", href: "/hire/answers", section: "Hiring", icon: "answers", when: "hiring" },
  { name: "Team", href: "/hire/team", section: "Hiring", icon: "team", when: "hiring" },
  { name: "Costs", href: "/control/costs", section: "Control", icon: "costs", keywords: "spend budget", when: "signedIn" },
  { name: "Evals", href: "/control/evals", section: "Control", icon: "evals", when: "signedIn" },
  { name: "Trust", href: "/trust", section: "Control", icon: "trust", keywords: "privacy security", when: "always" },
  { name: "Settings", href: "/app/settings", section: "Control", icon: "settings", keywords: "account privacy delete", when: "signedIn" },
  { name: "Model key", href: "/setup", section: "Control", icon: "settings", keywords: "openai provider api key", when: "local" },
];

export type Viewer = { signedIn: boolean; hiring: boolean; local: boolean };

export function visiblePages(viewer: Viewer): Page[] {
  return PAGES.filter(({ when }) => {
    if (when === "always") return true;
    if (!viewer.signedIn) return false;
    if (when === "hiring") return viewer.hiring;
    if (when === "local") return viewer.local;
    return true;
  });
}

/** Every word typed must appear somewhere in the text, in any order and any case. An empty query matches everything. */
export function matches(query: string, ...texts: (string | null | undefined)[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = texts.filter(Boolean).join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/** The matching items, those whose name starts with the query first; the order is otherwise kept. */
export function rank<T>(items: T[], query: string, name: (item: T) => string, ...extra: ((item: T) => string | null | undefined)[]): T[] {
  const q = query.trim().toLowerCase();
  const found = items.filter((item) => matches(q, name(item), ...extra.map((read) => read(item))));
  if (q === "") return found;
  const starts = found.filter((item) => name(item).toLowerCase().startsWith(q));
  return [...starts, ...found.filter((item) => !starts.includes(item))];
}

/** The agent page with the question in its address; the page sends it once (AgentScreen). */
export function askHref(text: string): string {
  const question = text.trim();
  return question === "" ? "/app/agent" : `/app/agent?q=${encodeURIComponent(question)}`;
}
