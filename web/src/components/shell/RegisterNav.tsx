"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useId, useRef, useState } from "react";
import { AccountMenu } from "@/features/auth/AccountMenu";
import { useMe } from "@/features/auth/queries";
import { useCommandBar } from "@/features/command/CommandBar";
import { pendingApprovalsQuery } from "@/features/campaigns/queries";
import { localStatusQuery } from "@/features/local/queries";
import { useApi } from "@/lib/api/context";
import { unwrap } from "@/lib/api/errors";
import { PRODUCT_NAME } from "@/lib/product";
import {
  AgentGlyph,
  AnswersGlyph,
  ApplicationsGlyph,
  CostsGlyph,
  EvalsGlyph,
  JobsGlyph,
  LogoMark,
  MenuGlyph,
  RecordGlyph,
  RecorderGlyph,
  RolesGlyph,
  RunsGlyph,
  SearchGlyph,
  SettingsGlyph,
  TeamGlyph,
  TodayGlyph,
  TrustGlyph,
} from "../icons/design";
import styles from "./header.module.css";
import { NavLink } from "./NavLink";
import { ThemeIconButton, ThemeSwitch } from "./ThemeToggle";

function Group({ label, children }: { label?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className={styles.group}>
      {label && (
        <span id={id} className={styles.groupLabel}>
          {label}
        </span>
      )}
      <ul aria-labelledby={label ? id : undefined}>{children}</ul>
    </div>
  );
}

/** Local mode: which model the agents call, and whether it has a key. The key itself never reaches the browser. */
function ModelCell() {
  const api = useApi();
  const status = useQuery(localStatusQuery(api));
  const model = status.data?.model;
  const missing = model !== undefined && !model.key_set;
  return (
    <Link href="/setup" className={styles.modelCell}>
      {model?.key_set && <i className="live" aria-hidden="true" />}
      <span className={styles.modelText}>
        <small>Model key</small>
        <code className={styles.modelValue} data-missing={missing || undefined}>
          {model === undefined ? "…" : model.key_set ? `${model.provider} ···${model.key_last4 ?? ""}` : "Not set. Add one"}
        </code>
      </span>
    </Link>
  );
}

/** The Search ⌘K trigger: it opens the command bar (features/command), which also answers ⌘K / Ctrl+K itself. */
function SearchButton() {
  const { open } = useCommandBar();
  return (
    <button type="button" className={styles.search} onClick={open} aria-keyshortcuts="Meta+K Control+K">
      <SearchGlyph />
      <span>Search</span>
      <kbd className={styles.kbd}>⌘K</kbd>
    </button>
  );
}

/** What waits for approval right now, and whether an agent run is going: the Today count and the live dot. */
function useNavSignals(signedIn: boolean) {
  const api = useApi();
  const pending = useQuery({ ...pendingApprovalsQuery(api), enabled: signedIn });
  const running = useQuery({
    queryKey: ["control", "runs", "running"] as const,
    queryFn: ({ signal }) => unwrap(api.GET("/v1/control/runs", { params: { query: { status: "running", limit: 1 } }, signal })),
    enabled: signedIn,
    refetchInterval: 30_000,
  });
  return { waiting: pending.data?.length ?? 0, live: (running.data?.runs.length ?? 0) > 0 };
}

const TABS = [
  { href: "/app/today", label: "Today", icon: <TodayGlyph size={20} /> },
  { href: "/app/campaigns", label: "Applications", icon: <ApplicationsGlyph size={20} /> },
  { href: "/jobs", label: "Jobs", icon: <JobsGlyph size={20} /> },
  { href: "/app/record", label: "Record", icon: <RecordGlyph size={20} /> },
];

/** The phone's bottom bar (design .tabs): the four places used most. Everything else is under Menu in the header. */
function PhoneTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Sections" className={styles.tabs}>
      {TABS.map((tab) => {
        const current = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link key={tab.href} href={tab.href} className={styles.tab} aria-current={current ? "page" : undefined}>
            {tab.icon}
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function RegisterNav({ local }: { local: boolean }) {
  const me = useMe();
  const pathname = usePathname();
  // The page the folded menu was opened on: following a link from it changes the page, which closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const signedIn = Boolean(me.data);
  const hiring = signedIn && (local || (me.data?.organizations ?? []).length > 0);
  const { waiting, live } = useNavSignals(signedIn);

  return (
    <>
      <div className={styles.bar}>
        <Link href={local ? "/app/today" : "/"} className={styles.brand} aria-label={`${PRODUCT_NAME} home`}>
          <LogoMark />
          <span className={styles.wordmark}>{PRODUCT_NAME}</span>
        </Link>
        <div className={styles.phoneActions}>
          <ThemeIconButton />
          {signedIn && (
            <>
              <Link href="/control/runs" className={styles.iconButton} aria-label={live ? "Agent runs, one is running" : "Agent runs"}>
                <RunsGlyph />
                {live && <i className={`live ${styles.iconDot}`} aria-hidden="true" />}
              </Link>
              <Link href="/app/settings" className={styles.iconButton} aria-label="Settings">
                <SettingsGlyph />
              </Link>
            </>
          )}
          <button
            ref={button}
            type="button"
            className={styles.iconButton}
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="register-panel"
            onClick={() => setOpenOn(open ? null : pathname)}
          >
            <MenuGlyph />
          </button>
        </div>
      </div>
      <div
        id="register-panel"
        className={styles.panel}
        data-open={open || undefined}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpenOn(null);
            button.current?.focus();
          }
        }}
      >
        {signedIn && <SearchButton />}
        <nav aria-label="Main" className={styles.nav}>
          {signedIn ? (
            <>
              <Group label="Job search">
                <NavLink
                  href="/app/today"
                  icon={<TodayGlyph />}
                  trailing={
                    waiting > 0 && (
                      <em className={styles.count}>
                        {waiting}
                        <span className="sr-only"> waiting for you</span>
                      </em>
                    )
                  }
                >
                  Today
                </NavLink>
                <NavLink href="/app/campaigns" icon={<ApplicationsGlyph />}>
                  Applications
                </NavLink>
                <NavLink href="/jobs" icon={<JobsGlyph />}>
                  Jobs
                </NavLink>
                <NavLink href="/app/record" icon={<RecordGlyph />}>
                  Your record
                </NavLink>
              </Group>
              <Group label="Agents">
                <NavLink href="/app/agent" icon={<AgentGlyph />}>
                  Agent
                </NavLink>
                <NavLink
                  href="/control/runs"
                  icon={<RunsGlyph />}
                  trailing={
                    live && (
                      <>
                        <i className={`live ${styles.trailingDot}`} aria-hidden="true" />
                        <span className="sr-only">, one is running</span>
                      </>
                    )
                  }
                >
                  Agent runs
                </NavLink>
                <NavLink href="/control/recorder" icon={<RecorderGlyph />}>
                  Flight recorder
                </NavLink>
              </Group>
              {hiring && (
                <Group label="Hiring">
                  <NavLink href="/hire/roles" icon={<RolesGlyph />}>
                    Roles
                  </NavLink>
                  <NavLink href="/hire/answers" icon={<AnswersGlyph />}>
                    Answers
                  </NavLink>
                  <NavLink href="/hire/team" icon={<TeamGlyph />}>
                    Team
                  </NavLink>
                </Group>
              )}
              <Group label="Control">
                <NavLink href="/control/costs" icon={<CostsGlyph />}>
                  Costs
                </NavLink>
                <NavLink href="/control/evals" icon={<EvalsGlyph />}>
                  Evals
                </NavLink>
                <NavLink href="/trust" icon={<TrustGlyph />}>
                  Trust
                </NavLink>
                <NavLink href="/app/settings" icon={<SettingsGlyph />}>
                  Settings
                </NavLink>
              </Group>
            </>
          ) : (
            <Group>
              <NavLink href="/jobs" icon={<JobsGlyph />}>
                Jobs
              </NavLink>
              <NavLink href="/trust" icon={<TrustGlyph />}>
                Trust
              </NavLink>
            </Group>
          )}
        </nav>
        <div className={styles.foot}>
          <ThemeSwitch />
          {local && signedIn && <ModelCell />}
          {!local && (
            <div className={styles.tools}>
              <AccountMenu />
            </div>
          )}
        </div>
      </div>
      {signedIn && <PhoneTabs />}
    </>
  );
}
