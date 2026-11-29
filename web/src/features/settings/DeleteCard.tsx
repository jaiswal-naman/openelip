"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import field from "@/components/ui/field.module.css";
import { ErrorState } from "@/components/ui/States";
import { authKeys, useMe } from "@/features/auth/queries";
import { deleteAccount, deleteLocalAccount, sendDeletionCode } from "@/features/privacy/api";
import { subprocessorsQuery } from "@/features/trust/queries";
import { useApi } from "@/lib/api/context";
import { describeFailure, problemOf } from "@/lib/api/problems";
import { waitPhrase } from "@/lib/labels";
import { CardHead } from "./CardHead";
import styles from "./settings.module.css";

// What a deletion removes, in the words of the screens that show it.
const REMOVED = [
  "Your record, which holds the rest of this list",
  "Your uploaded documents (resumes)",
  "Your facts, confirmed or not",
  "Your hard constraints",
  "Your preferences",
  "The change log",
  "Your consents",
  "Your sessions: you are signed out everywhere",
];
const FALLBACK_OUTSIDE =
  "Copies made outside this system, for example an email that has already been delivered to someone else, cannot be reached by deletion.";
export const DELETED_PATH = "/app/settings/deleted";
const CONFIRM_WORD = "DELETE";

/** The sentence under the code field for a code that did not work: how many tries are left, or that a new code is needed. */
function wrongCode(attemptsRemaining: number | null): string {
  if (attemptsRemaining === 0) return "That code can no longer be used. Send a new one.";
  const left = attemptsRemaining === null ? "" : ` ${attemptsRemaining} ${attemptsRemaining === 1 ? "try" : "tries"} left.`;
  return `That code does not match or has expired. Nothing was deleted.${left}`;
}

const BinGlyph = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon15}>
    <path d="M5 7h14M10 7V5h4v2M7 7l1 12.5h8L17 7" />
  </svg>
);

/**
 * 06 Delete your account (TRU-02, DECISIONS 4). Delete account opens a confirmation in the card that lists what is removed
 * and what cannot be reached. Server mode keeps the emailed six-digit code: the API checks it, and a wrong one changes
 * nothing. Local mode (one owner, no sign-in, no mail) confirms by typing DELETE.
 */
export function DeleteCard({ local }: { local: boolean }) {
  const api = useApi();
  const me = useMe();
  const outside = useQuery(subprocessorsQuery(api)).data?.outside_copies_statement ?? FALLBACK_OUTSIDE;
  const [asking, setAsking] = useState(false);

  return (
    <>
      <CardHead id="delete" />
      <p className={styles.tx}>Removes your account and everything in it. This cannot be undone.</p>
      {!asking ? (
        <div className={styles.row}>
          <button type="button" className={styles.danger} onClick={() => setAsking(true)}>
            <BinGlyph />
            Delete account
          </button>
        </div>
      ) : (
        <div className={styles.confirm} role="group" aria-labelledby="delete-confirm-title">
          <p className={styles.confirmTitle} id="delete-confirm-title">
            Delete your account and everything in it?
          </p>
          <details className={styles.removedBox}>
            <summary>What is removed, now</summary>
            <ul className={styles.removed}>
              {REMOVED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
          <p className={styles.hint}>{outside}</p>
          {local ? (
            <LocalConfirm onCancel={() => setAsking(false)} />
          ) : me.error ? (
            <ErrorState what="Could not load your account." error={me.error} onRetry={() => void me.refetch()} />
          ) : me.data ? (
            <CodeConfirm email={me.data.email} onCancel={() => setAsking(false)} />
          ) : (
            <p role="status" className={styles.hint}>
              Loading.
            </p>
          )}
        </div>
      )}
    </>
  );
}

/** On success the session is gone: forget the account and everything read, then say so on a page that needs no one signed in. */
function useAfterDeletion() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return () => {
    queryClient.removeQueries();
    queryClient.setQueryData(authKeys.me, null);
    router.replace(DELETED_PATH);
    router.refresh();
  };
}

/** Server mode: a fresh code to the account's own address, then the code. */
function CodeConfirm({ email, onCancel }: { email: string; onCancel: () => void }) {
  const api = useApi();
  const done = useAfterDeletion();
  const codeId = useId();
  const [validFor, setValidFor] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: () => sendDeletionCode(api, email),
    onSuccess: (sent) => {
      setValidFor(sent.expires_in_seconds);
      setCode("");
      setProblem(null);
    },
  });
  const erase = useMutation({
    mutationFn: (digits: string) => deleteAccount(api, digits),
    onSuccess: done,
    onError: (error) => {
      const found = problemOf(error);
      setProblem(found.kind === "code_invalid" ? wrongCode(found.attemptsRemaining) : describeFailure(error));
    },
  });
  const digits = code.replace(/\s/g, "");

  if (validFor === null) {
    return (
      <>
        <p className={styles.tx}>To make sure it is you, we send a six-digit code to {email}.</p>
        {send.isError && (
          <p role="alert" className={styles.err}>
            {describeFailure(send.error)}
          </p>
        )}
        <div className={styles.row}>
          <Button variant="quiet" onPress={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" isPending={send.isPending} onPress={() => send.mutate()}>
            Send code
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <p className={styles.tx}>
        We sent a six-digit code to <strong>{email}</strong>. It is valid for {waitPhrase(validFor)}.
      </p>
      <div className={field.field}>
        <label htmlFor={codeId} className={field.label}>
          Code from the email
        </label>
        <input
          id={codeId}
          className={`${field.input} ${styles.codeInput}`}
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          aria-invalid={problem !== null || undefined}
          aria-describedby={`${codeId}-hint`}
          onChange={(event) => setCode(event.target.value)}
          autoFocus
        />
        <span id={`${codeId}-hint`} className={problem ? field.error : field.hint} role={problem ? "alert" : undefined}>
          {problem ?? "Six digits. Pasting is fine."}
        </span>
      </div>
      <div className={styles.row}>
        <Button variant="quiet" onPress={onCancel}>
          Cancel
        </Button>
        <Button isDisabled={send.isPending || erase.isPending} onPress={() => send.mutate()}>
          Send a new code
        </Button>
        <button type="button" className={styles.dangerFill} disabled={!/^\d{6}$/.test(digits) || erase.isPending} onClick={() => erase.mutate(digits)}>
          Delete my account
        </button>
      </div>
      <p role="status" className="sr-only">
        {erase.isPending ? "Deleting your account." : ""}
      </p>
    </>
  );
}

/** Local mode: the one owner types DELETE (DECISIONS 4). There is no mail host to send a code through, and no sign-in. */
function LocalConfirm({ onCancel }: { onCancel: () => void }) {
  const api = useApi();
  const done = useAfterDeletion();
  const wordId = useId();
  const [word, setWord] = useState("");
  const typed = word.trim() === CONFIRM_WORD;
  const erase = useMutation({ mutationFn: () => deleteLocalAccount(api), onSuccess: done });
  return (
    <>
      <div className={field.field}>
        <label htmlFor={wordId} className={field.label}>
          Type DELETE to confirm
        </label>
        <input
          id={wordId}
          className={`${field.input} ${styles.codeInput}`}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={word}
          aria-invalid={erase.isError || undefined}
          aria-describedby={`${wordId}-hint`}
          onChange={(event) => setWord(event.target.value)}
          autoFocus
        />
        <span id={`${wordId}-hint`} className={erase.isError ? field.error : field.hint} role={erase.isError ? "alert" : undefined}>
          {erase.isError
            ? `${describeFailure(erase.error)} Nothing was deleted.`
            : "This installation has one owner and no sign-in, so no code is emailed."}
        </span>
      </div>
      <div className={styles.row}>
        <Button variant="quiet" onPress={onCancel}>
          Cancel
        </Button>
        <button type="button" className={styles.dangerFill} disabled={!typed || erase.isPending} onClick={() => erase.mutate()}>
          Delete account
        </button>
      </div>
      <p role="status" className="sr-only">
        {erase.isPending ? "Deleting your account." : ""}
      </p>
    </>
  );
}
