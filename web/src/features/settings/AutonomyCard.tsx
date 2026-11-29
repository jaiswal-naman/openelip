"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import field from "@/components/ui/field.module.css";
import { ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { autonomyQuery, useSaveAutonomy } from "@/features/autonomy/queries";
import { useApi } from "@/lib/api/context";
import { isFailure } from "@/lib/api/errors";
import { describeFailure } from "@/lib/api/problems";
import { AUTONOMY_LEVEL_LABELS, AUTONOMY_ROW_LABELS } from "@/lib/labels";
import { CardHead } from "./CardHead";
import { Choice, LockGlyph } from "./controls";
import styles from "./settings.module.css";

const levelLabel = (level: string) => AUTONOMY_LEVEL_LABELS[level] ?? level;
const SAVED = "Saved. Applies to new actions from now.";

/** Whether the undo window typed is one the API accepts: a whole number of minutes from 1 to 60. */
export const validUndoWindow = (text: string) => /^\d+$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 60;

/**
 * 04 Autonomy (GRD-01): one row per kind of outside action. A row offers only the levels the server allows; a row with one
 * level is a locked tag with its reason. The page never decides what is allowed: the server refuses anything else, and a
 * refusal puts the row back and says why. Profile sharing is a fixed line, and the campaign budget is the server's default.
 */
export function AutonomyCard() {
  const api = useApi();
  const autonomy = useQuery(autonomyQuery(api));
  const save = useSaveAutonomy();
  const [message, setMessage] = useState<{ row: string; text: string; ok: boolean } | null>(null);
  const [minutes, setMinutes] = useState<string | null>(null);

  return (
    <>
      <CardHead id="auto" />
      <p className={styles.mut}>How much your agents may do before they ask you. Follow-ups and applications are never sent without your approval.</p>
      {autonomy.isPending ? (
        <p role="status" className={styles.mut}>
          Loading your autonomy settings.
        </p>
      ) : autonomy.isError ? (
        <ErrorState what="Could not load your autonomy settings." error={autonomy.error} onRetry={() => void autonomy.refetch()} />
      ) : (
        (() => {
          const data = autonomy.data;
          const typed = minutes ?? String(data.undo_window_minutes);

          function change(type: string, level: string) {
            setMessage(null);
            save.mutate(
              { version: data.version, actions: { [type]: { level } } },
              {
                onSuccess: () => setMessage({ row: type, text: SAVED, ok: true }),
                onError: (error) =>
                  setMessage({
                    row: type,
                    text: `${describeFailure(error)} ${isFailure(error, "autonomy_not_allowed") ? "Your choice was put back." : "Your choice was not saved."}`,
                    ok: false,
                  }),
              },
            );
          }

          function saveWindow() {
            if (!validUndoWindow(typed)) {
              setMessage({ row: "undo", text: "Enter a whole number from 1 to 60.", ok: false });
              return;
            }
            setMessage(null);
            save.mutate(
              { version: data.version, undo_window_minutes: Number(typed) },
              {
                onSuccess: () => setMessage({ row: "undo", text: "Saved", ok: true }),
                onError: (error) => setMessage({ row: "undo", text: `${describeFailure(error)} Your choice was not saved.`, ok: false }),
              },
            );
          }

          const note = (row: string) =>
            message !== null &&
            message.row === row &&
            (message.ok ? (
              <span role="status" className={styles.saved}>
                <Tag tone="ok">{message.text}</Tag>
              </span>
            ) : (
              <p role="alert" className={styles.err}>
                {message.text}
              </p>
            ));

          return (
            <>
              <ul className={styles.actions}>
                {Object.entries(data.actions).map(([type, row]) => {
                  const words = AUTONOMY_ROW_LABELS[type] ?? { name: type, locked: "This cannot be changed." };
                  const locked = row.allowed_levels.length <= 1;
                  const titleId = `auto-${type}`;
                  const showReason = locked || !row.allowed_levels.includes("tell_me_after");
                  return (
                    <li key={type} className={styles.ar}>
                      <div className={styles.at}>
                        <b id={titleId}>{words.name}</b>
                        {showReason && <small>{words.locked}</small>}
                      </div>
                      {locked ? (
                        <Tag icon={<LockGlyph />}>{levelLabel(row.level)}</Tag>
                      ) : (
                        <Choice
                          label={words.name}
                          labelledBy={titleId}
                          value={row.level}
                          disabled={save.isPending}
                          options={row.allowed_levels.map((level) => ({ value: level, label: levelLabel(level) }))}
                          onChange={(level) => change(type, level)}
                        />
                      )}
                      {note(type)}
                    </li>
                  );
                })}
                <li className={styles.ar}>
                  <div className={styles.at}>
                    <b>Share my profile</b>
                    <small>No agent shares your profile or your address on its own.</small>
                  </div>
                  <Tag icon={<LockGlyph />}>Only when you accept an introduction</Tag>
                </li>
                <li className={styles.ar}>
                  <div className={styles.undo}>
                    <label className={field.field}>
                      <span className={field.label}>Undo window for follow-ups (minutes, 1 to 60)</span>
                      <input
                        className={`${field.input} ${styles.minutes}`}
                        type="number"
                        min={1}
                        max={60}
                        step={1}
                        inputMode="numeric"
                        value={typed}
                        aria-invalid={(message?.row === "undo" && !message.ok) || undefined}
                        onChange={(event) => {
                          setMinutes(event.target.value);
                          if (message?.row === "undo") setMessage(null);
                        }}
                      />
                    </label>
                    <Button isPending={save.isPending} onPress={saveWindow}>
                      Save undo window
                    </Button>
                    {note("undo")}
                  </div>
                </li>
              </ul>
              <div className={styles.budget}>
                <span className={styles.tic} aria-hidden="true">
                  <svg viewBox="0 0 24 24" className={styles.icon15}>
                    <rect x="4.5" y="3.5" width="15" height="17" rx="2" />
                    <path d="M14.5 8.5h-3.2a1.6 1.6 0 0 0 0 3.2h1.4a1.6 1.6 0 0 1 0 3.2H9.5M12 7v10" />
                  </svg>
                </span>
                <div>
                  Default budget for a new campaign: <b>USD {data.campaign_budget_default_usd}</b>
                  <small>Set by the server; each campaign can raise its own.</small>
                </div>
              </div>
            </>
          );
        })()
      )}
    </>
  );
}
