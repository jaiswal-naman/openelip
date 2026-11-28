"use client";

import type { ReactNode } from "react";
import { ArrowRightGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { ArrowLeftGlyph } from "./glyphs";
import styles from "./steps.module.css";

/**
 * The foot of an onboarding step (design `.obfoot`): a ghost Back on the left and the step's one forward action on the
 * right. `next` is either a Continue-style button (label and press) or any node the step draws itself.
 */
export function StepFoot({ onBack, next }: { onBack?: () => void; next?: { label: string; onPress: () => void } | ReactNode }) {
  return (
    <div className={styles.foot}>
      {onBack ? (
        <Button onPress={onBack}>
          <ArrowLeftGlyph size={14} />
          Back
        </Button>
      ) : (
        <span />
      )}
      {isAction(next) ? (
        <Button variant="primary" onPress={next.onPress}>
          {next.label}
          <ArrowRightGlyph size={14} />
        </Button>
      ) : (
        next
      )}
    </div>
  );
}

function isAction(next: unknown): next is { label: string; onPress: () => void } {
  return typeof next === "object" && next !== null && "onPress" in next && "label" in next;
}
