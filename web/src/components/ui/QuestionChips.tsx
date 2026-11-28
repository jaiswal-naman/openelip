import { SparkGlyph } from "../icons/design";
import kit from "./kit.module.css";

/** Suggested questions (design .qs / .qk): each a button with a spark. On a phone they scroll sideways in one row. */
export function QuestionChips({ label, questions, onPick }: { label: string; questions: string[]; onPick: (question: string) => void }) {
  if (questions.length === 0) return null;
  return (
    <ul className={kit.chips} aria-label={label}>
      {questions.map((question) => (
        <li key={question} style={{ display: "contents" }}>
          <button type="button" className={kit.chip} onClick={() => onPick(question)}>
            <SparkGlyph />
            <span>{question}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
