import { Steps } from "@/components/ui/Steps";
import styles from "./onboarding.module.css";
import { type FlowStep, nextTitle, setupSteps, STEP_TITLES } from "./setupSteps";

/**
 * The head of every onboarding step (design 00-onboarding-02…07): the eyebrow, the step's title, the seven-step indicator
 * whose done steps link back, and what comes next.
 */
export function OnboardingHead({ step, doc }: { step: FlowStep; doc: string | null }) {
  const next = nextTitle(step);
  return (
    <header className={styles.head}>
      <p className={`t-eyebrow muted ${styles.eyebrow}`}>Setting up your career record</p>
      <h1 className={`t-page ${styles.title}`}>{STEP_TITLES[step]}</h1>
      <Steps label="Setup steps" steps={setupSteps(step, doc)} />
      {next && <p className={styles.nextup}>Next: {next}</p>}
    </header>
  );
}
