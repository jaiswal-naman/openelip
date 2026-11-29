"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightGlyph, CheckGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { AiConsentSheet } from "@/features/consent/AiConsentSheet";
import { useAiConsent } from "@/features/consent/useAiConsent";
import { AiOffNotice } from "@/features/record/AiOffNotice";
import { ArrowLeftGlyph, ShieldGlyph } from "./glyphs";
import styles from "./onboarding.module.css";
import { TODAY_HREF } from "./setupSteps";

export const SETTINGS_AI_HREF = "/app/settings?section=privacy";

/**
 * Step 2 (design 00-onboarding-02-consent, the consent screen kept by DECISIONS 7). Agreed: a green shield, when it was
 * agreed and where to withdraw it, Back and Continue. Not agreed yet: the consent sheet, with every provider and what each
 * receives, and nothing is sent until the person agrees. No provider at all: there is nothing to agree to.
 */
export function ConsentStep({ onContinue, onSkip }: { onContinue: () => void; onSkip: () => void }) {
  const ai = useAiConsent();

  if (ai.gate === "loading") {
    return ai.error ? (
      <ErrorState what="Could not load the AI providers." error={ai.error} onRetry={() => void ai.refetch()} />
    ) : (
      <section className={`${styles.panel} rise`} aria-label="Consent to AI processing">
        <p role="status" className="muted">
          Loading the list of AI providers.
        </p>
      </section>
    );
  }

  if (ai.gate === "ai_disabled") {
    return (
      <>
        <AiOffNotice reason="ai_disabled" />
        <NavRow>
          <Button variant="primary" onPress={onSkip}>
            Continue without AI
            <ArrowRightGlyph size={14} />
          </Button>
        </NavRow>
      </>
    );
  }

  if (ai.gate === "ready") {
    const at = ai.consent?.granted_at ?? null;
    return (
      <>
        <section className={`${styles.panel} rise`} style={{ ["--rise-delay" as string]: "60ms" }} aria-label="Consent to AI processing">
          <div className={styles.consent}>
            <span className={styles.shield}>
              <ShieldGlyph size={20} />
            </span>
            <div>
              <Tag tone="ok" icon={<CheckGlyph size={12} />}>
                Agreed
              </Tag>
              <p>
                You agreed to AI processing
                {at && (
                  <>
                    {" "}
                    on <LocalTime iso={at} />
                  </>
                )}
                . You can withdraw this in Settings at any time.
              </p>
            </div>
          </div>
          <dl className={styles.kv}>
            {at && (
              <>
                <dt>Agreed on</dt>
                <dd>
                  <LocalTime iso={at} />
                </dd>
              </>
            )}
            <dt>Withdraw</dt>
            <dd>
              <Link href={SETTINGS_AI_HREF}>In Settings, at any time</Link>
            </dd>
          </dl>
        </section>
        <NavRow>
          <Button variant="primary" onPress={onContinue}>
            Continue
            <ArrowRightGlyph size={14} />
          </Button>
        </NavRow>
      </>
    );
  }

  return (
    <>
      <section className={`${styles.panel} rise`} style={{ ["--rise-delay" as string]: "60ms" }} aria-label="Consent to AI processing">
        <AiConsentSheet onAgreed={onContinue} onNotNow={onSkip} />
      </section>
      <NavRow />
    </>
  );
}

/** Back to Today's Get started on the left, the step's own forward button on the right (design .navrow). */
function NavRow({ children }: { children?: ReactNode }) {
  return (
    <div className={styles.navrow}>
      <LinkButton href={TODAY_HREF}>
        <ArrowLeftGlyph size={14} />
        Back
      </LinkButton>
      {children}
    </div>
  );
}
