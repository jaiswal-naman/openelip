"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { useMe } from "@/features/auth/queries";
import { useAiConsent } from "@/features/consent/useAiConsent";
import { ConstraintCards } from "@/features/record/ConstraintCards";
import { PreferenceInput } from "@/features/record/PreferenceInput";
import { ConsentStep } from "./ConsentStep";
import { parseTab } from "./facts";
import { FactsStep } from "./FactsStep";
import { MatchesStep } from "./MatchesStep";
import { OnboardingHead } from "./OnboardingHead";
import styles from "./onboarding.module.css";
import { FLOW_STEPS, type FlowStep } from "./setupSteps";
import { UploadStep } from "./UploadStep";

// The six steps of FRONTEND_UI 3.2, shown as steps 2 to 7 after Today's Get started (setupSteps.ts).
const STEPS = FLOW_STEPS;
type Step = FlowStep;
// The steps the design draws in the wide column (the facts' two columns, the preferences' list); the rest are narrow.
const WIDE: Step[] = ["facts", "preferences"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGN_IN = `/sign-in?next=${encodeURIComponent("/onboarding")}`;
// Where a person goes when they skip the resume: past the upload and the fact review, to the intake.
const INTAKE: Step = "constraints";

function parseStep(raw: string | null): Step {
  return (STEPS as readonly string[]).includes(raw ?? "") ? (raw as Step) : "consent";
}

/**
 * Onboarding (FRONTEND_UI 3.2): consent to AI processing, upload a resume, confirm the facts read from it, then the
 * intake, and last the time zone the morning brief is read in and the first matches. The step is in the address (?step=),
 * and so is the resume being read (&doc=), so a reload or the back button lands where the person was. Every step works
 * without AI: a person who says "Not now" skips the two that need it.
 */
export function OnboardingFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const me = useMe();
  const step = parseStep(params.get("step"));
  const rawDoc = params.get("doc");
  const documentId = rawDoc !== null && UUID.test(rawDoc) ? rawDoc : null;

  // A session that ended while the page was open: back to sign in, and then back here.
  useEffect(() => {
    if (me.data === null) router.replace(SIGN_IN);
  }, [me.data, router]);

  // The heading takes focus when the step changes, so a screen reader starts at the top of the new step. The page header
  // draws the heading, so it is found from the flow's own element.
  const sheet = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    const heading = sheet.current?.querySelector("h1");
    if (!heading) return;
    heading.tabIndex = -1;
    if (shown.current === step) return;
    shown.current = step;
    heading.focus();
  }, [step]);

  const address = (next: Step, doc: string | null) => `/onboarding?step=${next}${doc ? `&doc=${doc}` : ""}`;
  const go = (next: Step, doc: string | null = documentId) => router.push(address(next, doc));
  const index = STEPS.indexOf(step);
  const after = STEPS[index + 1];
  const before = index > 0 ? STEPS[index - 1] : null;
  // Consent, upload and facts draw their own Back and forward buttons (design .navrow); the intake steps share the bar below.
  const ownNav = step === "consent" || step === "upload" || step === "facts";
  const hasNext = step === "constraints" || step === "preferences";

  return (
    <div className={`${styles.flow} ${WIDE.includes(step) ? "" : styles.narrow}`} ref={sheet}>
      <OnboardingHead step={step} doc={documentId} />

      <div className={styles.body}>
        {step === "consent" && <ConsentStep onContinue={() => go("upload")} onSkip={() => go(INTAKE)} />}
        {step === "upload" && (
          <UploadStep
            documentId={documentId}
            onDocumentChange={(id) => router.replace(address("upload", id))}
            onDone={(id) => go("facts", id)}
            onSkip={() => go(INTAKE)}
            onBack={() => go("consent")}
          />
        )}
        {step === "facts" && (
          <FactsStep
            documentId={documentId}
            tab={parseTab(params.get("kind"))}
            tabHref={(kind) => `${address("facts", documentId)}&kind=${kind}`}
            onUpload={() => go("upload")}
            onBack={() => go("upload")}
            onContinue={() => go("constraints")}
          />
        )}
        {step === "constraints" && (
          <>
            <SkippedNote />
            <p className={styles.lead}>
              A hard constraint is a rule, enforced in code: a job that breaks it is never shown to you. Each card reads your answer
              back before it is saved. You can skip any of them; a skipped card is not enforced.
            </p>
            <ConstraintCards mode="intake" />
          </>
        )}
        {step === "preferences" && (
          <>
            <p className={styles.lead}>
              Preferences are softer. They are used to rank jobs, never to hide them. Anything we cannot check in job data is a
              preference, not a guarantee.
            </p>
            <PreferenceInput />
          </>
        )}
        {step === "matches" && <MatchesStep />}
      </div>

      {!ownNav && (before !== null || hasNext) && (
        <div className={styles.bar}>
          {before !== null ? (
            <Button onPress={() => go(before)}>
              Back
            </Button>
          ) : (
            <span />
          )}
          {hasNext && (
            <Button variant="primary" onPress={() => go(after)}>
              {step === "preferences" ? "Finish" : "Continue"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Said at the start of the intake to someone who skipped the resume: why it was not read, and where facts can be typed. */
function SkippedNote() {
  const ai = useAiConsent();
  if (ai.gate === "ready" || ai.gate === "loading") return null;
  return (
    <p className={styles.note}>
      {ai.gate === "ai_disabled"
        ? "AI features are off on this installation, so your resume cannot be read automatically."
        : "Your resume cannot be read automatically without AI processing, so the upload and the fact review were skipped."}{" "}
      You can type your facts yourself on <Link href="/app/record">your record page</Link>.
    </p>
  );
}
