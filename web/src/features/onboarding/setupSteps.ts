import type { Step } from "@/components/ui/Steps";

/**
 * The seven setup steps the design shows on Today's Get started panel and at the head of every onboarding step: Get started
 * (Today itself), then the six steps of the onboarding flow (FRONTEND_UI 3.2). The flow's own step names are the keys.
 */
export const FLOW_STEPS = ["consent", "upload", "facts", "constraints", "preferences", "matches"] as const;
export type FlowStep = (typeof FLOW_STEPS)[number];

/** The short name in the step indicator. */
export const STEP_LABELS: Record<FlowStep, string> = {
  consent: "AI consent",
  upload: "Resume",
  facts: "Facts",
  constraints: "Constraints",
  preferences: "Preferences",
  matches: "First matches",
};

/** The page title of each step, also said after "Next:" on the step before. */
export const STEP_TITLES: Record<FlowStep, string> = {
  consent: "AI processing",
  upload: "Upload your resume",
  facts: "Check what we read",
  constraints: "Your hard constraints",
  preferences: "Your preferences",
  matches: "Time zone and first matches",
};

export const TODAY_HREF = "/app/today";

/** The address of a step; the resume being read rides along so going back to it does not lose it. */
export function stepHref(step: FlowStep, doc: string | null = null): string {
  return `/onboarding?step=${step}${doc && (step === "upload" || step === "facts") ? `&doc=${doc}` : ""}`;
}

/**
 * The seven pills for the step indicator. `current` null is Today's Get started panel (step 1 is current). Steps before the
 * current one are done and link back; the rest are plain.
 */
export function setupSteps(current: FlowStep | null, doc: string | null = null): Step[] {
  const at = current === null ? -1 : FLOW_STEPS.indexOf(current);
  return [
    { label: "Get started", state: current === null ? "current" : "done", href: TODAY_HREF },
    ...FLOW_STEPS.map((step, index): Step => ({
      label: STEP_LABELS[step],
      state: index < at ? "done" : index === at ? "current" : "todo",
      href: stepHref(step, doc),
    })),
  ];
}

/** "Next: Upload your resume": the title of the step after, or null on the last one. */
export function nextTitle(current: FlowStep): string | null {
  const after = FLOW_STEPS[FLOW_STEPS.indexOf(current) + 1];
  return after ? STEP_TITLES[after] : null;
}
