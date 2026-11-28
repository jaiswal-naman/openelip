"use client";

import { useState } from "react";
import { CrewMark } from "@/components/ui/CrewPlate";
import { Panel } from "@/components/ui/Panel";
import { segmentedClass } from "@/components/ui/Segmented";
import { Tag } from "@/components/ui/Tag";
import { Button } from "@/components/ui/Button";
import { DISCARD_REASON_LABELS } from "@/lib/labels";
import type { CampaignDetail } from "../queries";
import pk from "./packet.module.css";

// A panel lists this many before "Show more", so the tab fits the screen (no long pages)
const FIRST = 3;

const PrepGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="9" y="3.5" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5M9 20.5h6" />
  </svg>
);

type Filter = "all" | "gaps";

/**
 * Interview preparation (screen 14, CMP-05): until the Coach has written anything, the empty state "No interview recorded
 * yet". Then the questions they may ask, each tied to a requirement, with a gap framed honestly; what to ask them, from the
 * dossier; and how many items were removed and why. Text only; every number is counted from the stored prep.
 */
export function PrepTab({ prep }: { prep: CampaignDetail["prep"] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [allQuestions, setAllQuestions] = useState(false);
  const [allAsks, setAllAsks] = useState(false);

  if (prep === null) {
    return (
      <section className={`${pk.empty} rise`} style={{ display: "flex", flexDirection: "column", border: "1px solid var(--line-soft)", borderRadius: "var(--r-panel)", background: "var(--surface)" }} aria-labelledby="prep-empty">
        <span className={pk.emptyArt}>
          <PrepGlyph />
        </span>
        <h2 id="prep-empty" className={pk.emptyTitle}>
          No interview recorded yet
        </h2>
        <p>Preparation starts when you record an interview.</p>
      </section>
    );
  }

  const gaps = prep.questions.filter((question) => question.gap).length;
  const shown = filter === "gaps" ? prep.questions.filter((question) => question.gap) : prep.questions;
  const questions = allQuestions ? shown : shown.slice(0, FIRST);
  const asks = allAsks ? prep.ask_them : prep.ask_them.slice(0, FIRST);
  const reasons = Object.entries(prep.removed_by_reason ?? {}).filter(([, count]) => count > 0);
  const removed = reasons.reduce((sum, [, count]) => sum + count, 0);

  return (
    <div className={pk.body}>
      <Panel
        title="Questions they may ask"
        sub={`${prep.questions.length} ${prep.questions.length === 1 ? "question" : "questions"}, each tied to a requirement of the job`}
        aside={
          <span className={pk.by}>
            <CrewMark role="coach" />
            Prepared by the Coach
          </span>
        }
        className={pk.main}
      >
        {prep.questions.length === 0 ? (
          <p className={pk.note}>No supported questions were written.</p>
        ) : (
          <>
            {gaps > 0 && (
              <nav aria-label="Which questions" className={segmentedClass.list}>
                {(["all", "gaps"] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={segmentedClass.item}
                    aria-current={filter === key ? "true" : undefined}
                    style={{ border: 0, background: filter === key ? undefined : "none", font: "inherit" }}
                    onClick={() => {
                      setFilter(key);
                      setAllQuestions(false);
                    }}
                  >
                    {key === "all" ? "All" : "Gaps in your record"}
                    <em className={segmentedClass.count}>{key === "all" ? prep.questions.length : gaps}</em>
                  </button>
                ))}
              </nav>
            )}
            <ol className={pk.qas} aria-label="Questions they may ask">
              {questions.map((question, index) => (
                <li key={`${index}:${question.text}`} className={pk.qa}>
                  <h3 className={pk.qaTitle}>
                    <span className={pk.num} aria-hidden="true">
                      {prep.questions.indexOf(question) + 1}
                    </span>
                    {question.text}
                  </h3>
                  {question.gap ? (
                    <p className={pk.answer}>
                      <Tag tone="warn">A gap in your record</Tag> {question.framing || "Be honest about it and say what you would do."}
                    </p>
                  ) : (
                    question.framing !== "" && <p className={pk.answer}>{question.framing}</p>
                  )}
                  {question.requirement_id != null && <span className={pk.by}>Tests a requirement of the job.</span>}
                </li>
              ))}
            </ol>
            {shown.length > FIRST && (
              <div>
                <Button size="sm" variant="quiet" onPress={() => setAllQuestions((on) => !on)}>
                  {allQuestions ? "Show fewer" : `Show ${shown.length - FIRST} more`}
                </Button>
              </div>
            )}
          </>
        )}
      </Panel>
      <div className={pk.side}>
        <Panel title="Ask them" sub="From the company's own pages" delay={60} slim>
          {prep.ask_them.length === 0 ? (
            <p className={pk.note}>Nothing to ask is supported by the company&apos;s pages.</p>
          ) : (
            <>
              <ul className={pk.qas} aria-label="Ask them">
                {asks.map((item, index) => (
                  <li key={`${index}:${item.text}`} className={pk.yrow}>
                    {item.text}
                  </li>
                ))}
              </ul>
              {prep.ask_them.length > FIRST && (
                <div>
                  <Button size="sm" variant="quiet" onPress={() => setAllAsks((on) => !on)}>
                    {allAsks ? "Show fewer" : `Show ${prep.ask_them.length - FIRST} more`}
                  </Button>
                </div>
              )}
            </>
          )}
        </Panel>
        <Panel title="Checked against your record" delay={120} slim>
          <p className={pk.note}>
            {removed === 0
              ? "Nothing was removed."
              : `${removed} ${removed === 1 ? "item was" : "items were"} removed because your record or the dossier does not support ${removed === 1 ? "it" : "them"}.`}
          </p>
          {reasons.length > 0 && (
            <ul className={pk.mixList}>
              {reasons.map(([code, count]) => (
                <li key={code}>
                  {DISCARD_REASON_LABELS[code] ?? code}
                  <b>{count}</b>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
