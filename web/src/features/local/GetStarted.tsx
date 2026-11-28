"use client";

import { useQuery } from "@tanstack/react-query";
import { LinkButton } from "@/components/ui/LinkButton";
import { Pill } from "@/components/ui/Pill";
import { recordQuery } from "@/features/record/api";
import { hasReadResume } from "@/features/record/hasReadResume";
import { useApi } from "@/lib/api/context";
import { localStatusQuery } from "./queries";
import styles from "./getStarted.module.css";

/**
 * Local mode, on Today: the two things that turn the agents on, offered here instead of standing in the way at the door.
 * Every screen is open without them; this card only says what is still missing and goes away once both are done.
 */
export function GetStarted() {
  const api = useApi();
  const status = useQuery(localStatusQuery(api));
  const record = useQuery(recordQuery(api));
  if (status.data === undefined || record.data === undefined) return null;
  const keySet = status.data.model.key_set;
  const resumeRead = hasReadResume(record.data);
  if (keySet && resumeRead) return null;

  const steps = [
    {
      done: keySet,
      title: "Add a model key",
      text: "The agents think with your own OpenAI or Anthropic key. It is sealed in this computer's database.",
      href: "/setup?next=%2Fapp%2Ftoday",
      action: "Add a key",
    },
    {
      done: resumeRead,
      title: "Upload your resume and set your rules",
      text: "Every fact is tied to the resume line it came from. Your dealbreakers filter jobs before any model sees them.",
      href: "/onboarding",
      action: "Upload a resume",
    },
  ];

  return (
    <section className={styles.card} aria-labelledby="get-started-title">
      <h2 id="get-started-title" className="t-section">
        Get started
      </h2>
      <ol className={styles.steps}>
        {steps.map((step) => (
          <li key={step.title} className={styles.step}>
            <div className={styles.text}>
              <p className="t-card">{step.title}</p>
              <p className={styles.muted}>{step.text}</p>
            </div>
            {step.done ? (
              <Pill tone="ok">Done</Pill>
            ) : (
              <LinkButton href={step.href} size="sm" variant="primary">
                {step.action}
              </LinkButton>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
