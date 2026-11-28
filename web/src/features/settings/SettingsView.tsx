"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { TitleBlock } from "@/components/ui/TitleBlock";
import { useMe } from "@/features/auth/queries";
import { autonomyQuery } from "@/features/autonomy/queries";
import { useAiConsent } from "@/features/consent/useAiConsent";
import { useApi } from "@/lib/api/context";
import { AUTONOMY_LEVEL_LABELS, BRIEF_FREQUENCY_LABELS } from "@/lib/labels";
import { AiCard } from "./AiCard";
import { AutonomyCard } from "./AutonomyCard";
import { BriefCard, briefEmailIsOn } from "./BriefCard";
import { ChevronGlyph } from "./controls";
import { DeleteCard } from "./DeleteCard";
import { ExportSection } from "./ExportSection";
import { IntroCard, introIsOn } from "./IntroCard";
import { SECTIONS, type SectionId, sectionFrom, sectionNumber } from "./sections";
import styles from "./settings.module.css";

type Summary = { text: string; tone?: "ok" | "off" };

/** The one line under each section's name in the list, read from what the cards already load; "…" until it arrives. */
function useSummaries(exportRequested: boolean): Record<SectionId, Summary> {
  const api = useApi();
  const me = useMe();
  const ai = useAiConsent();
  const autonomy = useQuery(autonomyQuery(api));

  const aiSummary: Summary =
    ai.gate === "ready"
      ? { text: "On", tone: "ok" }
      : ai.gate === "consent_required"
        ? { text: "Off", tone: "off" }
        : ai.gate === "providers_changed"
          ? { text: "Agree again", tone: "off" }
          : ai.gate === "ai_disabled"
            ? { text: "Not set up" }
            : { text: "…" };

  let brief = "…";
  let intro = "…";
  if (me.data) {
    const frequency = BRIEF_FREQUENCY_LABELS[me.data.brief.frequency];
    brief = me.data.brief.frequency === "paused" ? frequency : `${frequency}, ${briefEmailIsOn(me.data) ? "emailed" : "not emailed"}`;
    intro = introIsOn(me.data) ? "Open to introductions" : "Off";
  }

  let auto = "…";
  if (autonomy.data) {
    const levels = [...new Set(Object.values(autonomy.data.actions).map((action) => action.level))];
    auto = levels.length === 1 ? (AUTONOMY_LEVEL_LABELS[levels[0]] ?? levels[0]) : "Set per action";
  }

  return {
    ai: aiSummary,
    brief: { text: brief },
    intro: { text: intro },
    auto: { text: auto },
    export: { text: exportRequested ? "Export requested" : "One ZIP file, kept 7 days" },
    delete: { text: "Cannot be undone" },
  };
}

/**
 * Settings (design 26-settings): the numbered section list on the left and one card on the right, with a "Section N of 6"
 * pager under it. The card shown is in the address (`?section=`), and a design hash such as `#s-delete` (the Trust page's
 * link) opens that card. On a phone the list becomes a row that scrolls sideways above the card.
 */
export function SettingsView({ initial, local }: { initial: SectionId; local: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [current, setCurrent] = useState<SectionId>(initial);
  const [exportId, setExportId] = useState<string | null>(null);
  const me = useMe();
  const summaries = useSummaries(exportId !== null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});

  // A hash link (#s-delete, the design's anchors) is only visible to the browser: read it after the first paint and on change.
  useEffect(() => {
    const read = () => {
      const hash = window.location.hash;
      if (hash.startsWith("#s-")) setCurrent(sectionFrom(null, hash));
    };
    const frame = window.requestAnimationFrame(read);
    window.addEventListener("hashchange", read);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", read);
    };
  }, []);

  // A session that ended while the page was open: to sign in, and back to the same card.
  useEffect(() => {
    if (me.data === null) router.replace(`/sign-in?next=${encodeURIComponent(`/app/settings?section=${current}`)}`);
  }, [me.data, router, current]);

  // On a phone the list is a row that scrolls sideways: keep the chosen section in view. Nothing moves on a wide screen.
  useEffect(() => {
    const tab = tabs.current[current];
    const row = tab?.parentElement;
    if (!tab || !row || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: Math.max(0, tab.offsetLeft - row.offsetLeft - 8) });
  }, [current]);

  const index = SECTIONS.findIndex((item) => item.id === current);

  function pick(id: SectionId, focus = false) {
    setCurrent(id);
    router.replace(`${pathname}?section=${id}`, { scroll: false });
    if (focus) tabs.current[id]?.focus();
  }

  // Arrow keys move between sections, as in any tab list; Home and End go to the first and last.
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const last = SECTIONS.length - 1;
    const next =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? (index + 1) % SECTIONS.length
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? (index - 1 + SECTIONS.length) % SECTIONS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    pick(SECTIONS[next].id, true);
  }

  const cards: Record<SectionId, ReactNode> = {
    ai: <AiCard />,
    brief: <BriefCard />,
    intro: <IntroCard />,
    auto: <AutonomyCard />,
    export: <ExportSection requestId={exportId} onRequested={setExportId} />,
    delete: <DeleteCard local={local} />,
  };
  const prev = index > 0 ? SECTIONS[index - 1] : null;
  const next = index < SECTIONS.length - 1 ? SECTIONS[index + 1] : null;

  return (
    <>
      <TitleBlock eyebrow="Control" title="Settings" lines={<p>Your AI consent, your morning brief, what your agents may do on their own, and your data.</p>} />
      <div className={`${styles.layout} rise`}>
        <div className={styles.nav} role="tablist" aria-orientation="vertical" aria-label="Settings sections" onKeyDown={onKey}>
          {SECTIONS.map((item) => {
            const on = item.id === current;
            const summary = summaries[item.id];
            return (
              <button
                key={item.id}
                ref={(node) => {
                  tabs.current[item.id] = node;
                }}
                type="button"
                role="tab"
                id={`tab-${item.id}`}
                aria-selected={on}
                aria-controls="settings-panel"
                tabIndex={on ? 0 : -1}
                className={styles.sn}
                data-on={on || undefined}
                data-danger={item.id === "delete" || undefined}
                onClick={() => pick(item.id)}
              >
                <span className={styles.nn} aria-hidden="true">
                  {sectionNumber(item.id)}
                </span>
                <b>{item.title}</b>
                <small data-tone={summary.tone}>{summary.text}</small>
                <span className={styles.chev}>
                  <ChevronGlyph />
                </span>
              </button>
            );
          })}
        </div>

        <section
          id="settings-panel"
          role="tabpanel"
          aria-labelledby={`${current}-title`}
          className={styles.card}
          data-danger={current === "delete" || undefined}
          tabIndex={-1}
        >
          <div className={styles.body} key={current}>
            {cards[current]}
          </div>
          <div className={styles.foot}>
            {prev && (
              <button type="button" onClick={() => pick(prev.id)}>
                <ChevronGlyph left />
                {prev.title}
              </button>
            )}
            <span className={styles.pos}>
              Section {index + 1} of {SECTIONS.length}
            </span>
            {next && (
              <button type="button" onClick={() => pick(next.id)}>
                {next.title}
                <ChevronGlyph />
              </button>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
