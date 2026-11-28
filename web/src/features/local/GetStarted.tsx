"use client";

import { useQuery } from "@tanstack/react-query";
import { ProgressRing } from "@/components/charts/ProgressRing";
import { CheckGlyph } from "@/components/icons/design";
import { LinkButton } from "@/components/ui/LinkButton";
import { Steps } from "@/components/ui/Steps";
import { Tag } from "@/components/ui/Tag";
import { KeyGlyph, UploadFileGlyph, UploadGlyph } from "@/features/onboarding/glyphs";
import { setupSteps, STEP_LABELS } from "@/features/onboarding/setupSteps";
import { recordQuery } from "@/features/record/api";
import { hasReadResume } from "@/features/record/hasReadResume";
import { useApi } from "@/lib/api/context";
import { localStatusQuery } from "./queries";
import styles from "./getStarted.module.css";

/**
 * Local mode, on Today (design 00-onboarding-01-today-first-open): the two things that turn the agents on, offered here
 * instead of standing in the way at the door. A ring counts what is done, the seven setup steps show where onboarding
 * starts, and each row says what is still missing. Every screen is open without them; the panel goes away once both are done.
 */
export function GetStarted() {
  const api = useApi();
  const status = useQuery(localStatusQuery(api));
  const record = useQuery(recordQuery(api));
  if (status.data === undefined || record.data === undefined) return null;
  const keySet = status.data.model.key_set;
  const resumeRead = hasReadResume(record.data);
  if (keySet && resumeRead) return null;

  const items = [
    {
      done: keySet,
      icon: <KeyGlyph size={15} />,
      title: "Add a model key",
      text: "The agents think with your own OpenAI or Anthropic key. It is sealed in this computer's database.",
      href: "/setup?next=%2Fapp%2Ftoday",
      action: "Add a key",
      actionIcon: <KeyGlyph size={14} />,
    },
    {
      done: resumeRead,
      icon: <UploadFileGlyph size={15} />,
      title: "Upload your resume and set your rules",
      text: "Every fact is tied to the resume line it came from. Your dealbreakers filter jobs before any model sees them.",
      href: "/onboarding",
      action: "Upload a resume",
      actionIcon: <UploadGlyph size={14} />,
    },
  ];
  const done = items.filter((item) => item.done).length;

  return (
    <section className={`${styles.card} rise`} style={{ ["--rise-delay" as string]: "60ms" }} aria-labelledby="get-started-title">
      <div className={styles.head}>
        <ProgressRing value={done} total={items.length} size={44} label={`${done} of ${items.length} get-started items done`} />
        <h2 className={styles.title}>
          <span id="get-started-title">Get started</span>
          <small>Two things before your first match run</small>
        </h2>
      </div>
      <div className={styles.steps}>
        <Steps label="Setup steps" steps={setupSteps(null)} />
      </div>
      <p className={styles.nextup}>Next: {STEP_LABELS.consent}</p>
      <ul className={styles.rows}>
        {items.map((item) => (
          <li key={item.title} className={styles.row} data-done={item.done || undefined}>
            <span className={styles.mark}>{item.icon}</span>
            <div className={styles.text}>
              <b>{item.title}</b>
              <small>{item.text}</small>
            </div>
            {item.done ? (
              <Tag tone="ok" icon={<CheckGlyph size={12} />}>
                Done
              </Tag>
            ) : (
              <LinkButton href={item.href} variant="primary">
                {item.actionIcon}
                {item.action}
              </LinkButton>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
