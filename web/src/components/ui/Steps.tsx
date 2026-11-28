import Link from "next/link";
import { CheckGlyph } from "../icons/design";
import kit from "./kit.module.css";

export type Step = { label: string; state: "done" | "current" | "todo"; href?: string };

/**
 * The step indicator (design ol.steps): numbered pills; a done step shows a green check and links back when it has an href,
 * the current one is outlined with aria-current="step".
 */
export function Steps({ label, steps }: { label: string; steps: Step[] }) {
  return (
    <ol className={kit.steps} aria-label={label}>
      {steps.map((step, index) => {
        const inner = (
          <>
            <i className={kit.stepMark} aria-hidden="true">
              {step.state === "done" ? <CheckGlyph /> : index + 1}
            </i>
            {step.label}
            {step.state === "done" && <span className="sr-only"> (done)</span>}
          </>
        );
        return (
          <li key={step.label}>
            {step.href && step.state === "done" ? (
              <Link href={step.href} className={kit.step} data-state={step.state}>
                {inner}
              </Link>
            ) : (
              <span className={kit.step} data-state={step.state} aria-current={step.state === "current" ? "step" : undefined}>
                {inner}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
