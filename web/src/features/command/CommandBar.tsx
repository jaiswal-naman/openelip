"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useEffect, useId, useMemo, useState } from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import {
  ActivityIcon,
  ArrowUpIcon,
  BotIcon,
  BriefcaseIcon,
  CalendarIcon,
  ClipboardListIcon,
  FileTextIcon,
  FlaskIcon,
  HistoryIcon,
  MessageSquareIcon,
  MoonIcon,
  ReceiptIcon,
  SearchIcon,
  SendIcon,
  ShieldCheckIcon,
  SlidersIcon,
  SunIcon,
  UsersIcon,
} from "@/components/icons/icons";
import { applicationsQuery } from "@/features/applications/queries";
import { useMe } from "@/features/auth/queries";
import { boardQuery } from "@/features/campaigns/queries";
import { MAX_QUERY_LENGTH } from "@/features/jobs/jobs";
import { todayQuery } from "@/features/matches/queries";
import { factKindLabel } from "@/features/record/labels";
import { recordQuery } from "@/features/record/api";
import type { Api } from "@/lib/api/client";
import { useApi } from "@/lib/api/context";
import { unwrap } from "@/lib/api/errors";
import { APPLICATION_STATUS_LABELS, CAMPAIGN_STAGE_LABELS } from "@/lib/labels";
import { useTheme } from "@/lib/theme";
import { askHref, GROUP_LABELS, GROUP_ORDER, type GroupId, type PageIcon, rank, visiblePages } from "./commands";
import styles from "./commandBar.module.css";

/** How long typing must pause before the job index is asked. */
export const JOB_SEARCH_DEBOUNCE_MS = 200;
const JOB_LIMIT = 5;
const LIST_LIMIT = 5;

type CommandBarContext = { open: () => void; close: () => void; toggle: () => void; isOpen: boolean };

const Context = createContext<CommandBarContext | null>(null);

/** Opens and closes the bar from anywhere under the provider (the sidebar's Search button). */
export function useCommandBar(): CommandBarContext {
  const value = useContext(Context);
  if (value === null) throw new Error("useCommandBar needs a CommandBarProvider above it");
  return value;
}

/**
 * Holds the bar's open state, listens for ⌘K / Ctrl+K anywhere on the page, and draws the bar. `local` is APP_MODE=local
 * (read on the server): it lists the hiring pages and the model key page, as the sidebar does.
 */
export function CommandBarProvider({ children, local = false }: { children: ReactNode; local?: boolean }) {
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((now) => !now);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(() => ({ open: () => setOpen(true), close: () => setOpen(false), toggle: () => setOpen((now) => !now), isOpen }), [isOpen]);

  return (
    <Context value={value}>
      {children}
      <CommandBar isOpen={isOpen} onOpenChange={setOpen} local={local} />
    </Context>
  );
}

/** The dialog itself. Escape, a click outside, and ⌘K close it; focus goes back where it was. */
export function CommandBar({ isOpen, onOpenChange, local = false }: { isOpen: boolean; onOpenChange: (open: boolean) => void; local?: boolean }) {
  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable className={styles.overlay}>
      <Modal className={styles.modal}>
        <Dialog aria-label="Command bar" className={styles.panel}>
          {({ close }) => <Palette close={close} local={local} />}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

type Item = { id: string; group: GroupId; label: string; detail?: string; icon: ReactNode; run: () => void };

const PAGE_ICONS: Record<PageIcon, ReactNode> = {
  today: <CalendarIcon />,
  applications: <SendIcon />,
  jobs: <BriefcaseIcon />,
  record: <FileTextIcon />,
  agent: <BotIcon />,
  runs: <ActivityIcon />,
  recorder: <HistoryIcon />,
  roles: <ClipboardListIcon />,
  answers: <MessageSquareIcon />,
  team: <UsersIcon />,
  costs: <ReceiptIcon />,
  evals: <FlaskIcon />,
  trust: <ShieldCheckIcon />,
  settings: <SlidersIcon />,
};

function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

function jobSearchQuery(api: Api, q: string) {
  return {
    queryKey: ["command", "jobs", q] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) => unwrap(api.GET("/v1/jobs", { params: { query: { q, limit: JOB_LIMIT } }, signal })),
  };
}

const prefersDark = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;

function Palette({ close, local }: { close: () => void; local: boolean }) {
  const api = useApi();
  const router = useRouter();
  const me = useMe();
  const { choice, setChoice } = useTheme();
  const [text, setText] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();
  const optionId = (id: string) => `${listId}-${id}`;

  const query = text.trim();
  const jobQ = useDebounced(query.slice(0, MAX_QUERY_LENGTH), JOB_SEARCH_DEBOUNCE_MS);
  const signedIn = Boolean(me.data);
  const viewer = { signedIn, local, hiring: signedIn && (local || (me.data?.organizations ?? []).length > 0) };

  // Only what the bar shows is asked for: today's matches when it opens, the rest once something is typed. The queries
  // share their keys with the pages, so what a page already loaded is not asked again.
  const typed = query !== "";
  const jobs = useQuery({ ...jobSearchQuery(api, jobQ), enabled: jobQ.length >= 2, placeholderData: keepPreviousData });
  const today = useQuery({ ...todayQuery(api), enabled: signedIn });
  const board = useQuery({ ...boardQuery(api, false), enabled: signedIn && typed });
  const applications = useQuery({ ...applicationsQuery(api), enabled: signedIn && typed });
  const record = useQuery({ ...recordQuery(api), enabled: signedIn && typed });

  const go = (href: string) => () => {
    close();
    router.push(href);
  };
  const dark = choice === "dark" || (choice === "system" && prefersDark());

  const items: Item[] = [];
  for (const page of rank(visiblePages(viewer), query, (p) => p.name, (p) => p.section, (p) => p.keywords)) {
    items.push({ id: `page-${page.href}`, group: "pages", label: page.name, detail: page.section, icon: PAGE_ICONS[page.icon], run: go(page.href) });
  }
  if (jobQ.length >= 2 && query.length >= 2) {
    for (const job of jobs.data ?? []) {
      items.push({ id: `job-${job.id}`, group: "jobs", label: job.title, detail: job.company_name, icon: <BriefcaseIcon />, run: go(`/jobs/${job.id}`) });
    }
  }
  for (const match of rank(today.data?.matches ?? [], query, (m) => m.job.title, (m) => m.job.company_name).slice(0, LIST_LIMIT)) {
    items.push({
      id: `match-${match.decision_id}`,
      group: "matches",
      label: match.job.title,
      detail: match.job.company_name,
      icon: <CalendarIcon />,
      run: go(`/app/matches/${match.decision_id}`),
    });
  }
  if (typed) {
    const cards = (board.data?.columns ?? []).flatMap((column) => column.campaigns.map((card) => ({ card, stage: column.stage })));
    for (const { card, stage } of rank(cards, query, ({ card: c }) => c.title, ({ card: c }) => c.company_name).slice(0, LIST_LIMIT)) {
      items.push({
        id: `campaign-${card.id}`,
        group: "work",
        label: card.title,
        detail: `${card.company_name} · ${CAMPAIGN_STAGE_LABELS[stage]}`,
        icon: <SendIcon />,
        run: go(`/app/campaigns/${card.id}`),
      });
    }
    for (const application of rank(applications.data ?? [], query, (a) => a.job_title, (a) => a.company_name).slice(0, LIST_LIMIT)) {
      items.push({
        id: `application-${application.id}`,
        group: "work",
        label: application.job_title,
        detail: `${application.company_name} · ${APPLICATION_STATUS_LABELS[application.status]}`,
        icon: <ClipboardListIcon />,
        run: go("/app/campaigns"),
      });
    }
    for (const fact of rank(record.data?.facts ?? [], query, (f) => f.statement, (f) => f.kind).slice(0, LIST_LIMIT)) {
      items.push({ id: `fact-${fact.id}`, group: "record", label: fact.statement, detail: factKindLabel(fact.kind), icon: <FileTextIcon />, run: go("/app/record") });
    }
  }
  const actions: Item[] = [];
  if (signedIn) {
    actions.push({
      id: "action-ask",
      group: "actions",
      label: typed ? `Ask the agent: “${query}”` : "Ask the agent",
      icon: <ArrowUpIcon />,
      run: go(askHref(query)),
    });
  }
  const others: (Item & { keywords: string })[] = [
    {
      id: "action-theme",
      group: "actions",
      label: dark ? "Switch to light mode" : "Switch to dark mode",
      keywords: "theme appearance colour color dark light",
      icon: dark ? <SunIcon /> : <MoonIcon />,
      run: () => {
        setChoice(dark ? "light" : "dark");
        close();
      },
    },
  ];
  if (signedIn) {
    others.push(
      { id: "action-onboarding", group: "actions", label: "Start onboarding", keywords: "setup resume upload begin", icon: <FileTextIcon />, run: go("/onboarding") },
      { id: "action-settings", group: "actions", label: "Open settings", keywords: "preferences account", icon: <SlidersIcon />, run: go("/app/settings") },
    );
  }
  // Asking the agent always fits what was typed, so it stays; the other actions are matched like everything else
  items.push(...actions, ...rank(others, query, (a) => a.label, (a) => a.keywords));

  const ordered = GROUP_ORDER.flatMap((group) => items.filter((item) => item.group === group));
  const active = ordered.length === 0 ? -1 : Math.min(activeIndex, ordered.length - 1);
  const activeItem = active >= 0 ? ordered[active] : undefined;

  useEffect(() => {
    if (activeItem === undefined) return;
    document.getElementById(optionId(activeItem.id))?.scrollIntoView?.({ block: "nearest" });
  });

  const searchingJobs = query.length >= 2 && (jobQ !== query.slice(0, MAX_QUERY_LENGTH) || jobs.isFetching);
  const groupNote: Partial<Record<GroupId, string>> = {};
  if (searchingJobs) groupNote.jobs = "Searching…";
  else if (jobs.isError && query.length >= 2) groupNote.jobs = "The job index could not be searched.";

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (ordered.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((active + 1) % ordered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((active - 1 + ordered.length) % ordered.length);
    } else if (event.key === "Enter" && activeItem !== undefined) {
      event.preventDefault();
      activeItem.run();
    }
  };

  const shownGroups = GROUP_ORDER.filter((group) => ordered.some((item) => item.group === group) || groupNote[group] !== undefined);
  const count = ordered.length;

  return (
    <>
      <div className={styles.field}>
        <SearchIcon size={20} />
        <input
          autoFocus
          className={styles.input}
          role="combobox"
          aria-expanded={count > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeItem === undefined ? undefined : optionId(activeItem.id)}
          aria-label="Search pages, jobs, matches and actions"
          placeholder="Search or type a command"
          value={text}
          maxLength={MAX_QUERY_LENGTH}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => {
            setText(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={onKeyDown}
        />
        <kbd className={styles.kbd}>Esc</kbd>
      </div>
      <div id={listId} role="listbox" aria-label="Results" className={styles.list}>
        {shownGroups.map((group) => {
          const headId = `${listId}-head-${group}`;
          return (
            <div key={group} role="group" aria-labelledby={headId} className={styles.group}>
              <div role="presentation" className={styles.head}>
                <span id={headId} className={styles.tag}>
                  {GROUP_LABELS[group]}
                </span>
                {groupNote[group] !== undefined && <small className={styles.note}>{groupNote[group]}</small>}
              </div>
              {ordered.map((item, index) =>
                item.group !== group ? null : (
                  <div
                    key={item.id}
                    id={optionId(item.id)}
                    role="option"
                    aria-selected={index === active}
                    data-active={index === active || undefined}
                    className={styles.option}
                    onMouseMove={() => index !== active && setActiveIndex(index)}
                    onMouseDown={(event) => event.preventDefault()} // keep focus in the field
                    onClick={item.run}
                  >
                    <span className={styles.icon}>{item.icon}</span>
                    <span className={styles.label}>{item.label}</span>
                    {item.detail !== undefined && <span className={styles.detail}>{item.detail}</span>}
                  </div>
                ),
              )}
            </div>
          );
        })}
        {count === 0 && shownGroups.length === 0 && <p className={styles.empty}>Nothing matches “{query}”.</p>}
      </div>
      <div className={styles.foot} aria-hidden="true">
        <span>
          <kbd className={styles.kbd}>↑</kbd>
          <kbd className={styles.kbd}>↓</kbd> to move
        </span>
        <span>
          <kbd className={styles.kbd}>↵</kbd> to open
        </span>
        <span>
          <kbd className={styles.kbd}>Esc</kbd> to close
        </span>
      </div>
      <p role="status" className={styles.sr}>
        {searchingJobs ? "" : count === 0 ? "No results" : `${count} ${count === 1 ? "result" : "results"}`}
      </p>
    </>
  );
}
