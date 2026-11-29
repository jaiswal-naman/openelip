"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowRightGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { LocalTime } from "@/components/ui/Viewer";
import { authKeys } from "@/features/auth/queries";
import { AiConsentSheet } from "@/features/consent/AiConsentSheet";
import { useAiConsent } from "@/features/consent/useAiConsent";
import { AiOffNotice } from "@/features/record/AiOffNotice";
import { withdrawAiProcessing } from "@/features/privacy/api";
import { useApi } from "@/lib/api/context";
import { describeFailure } from "@/lib/api/problems";
import { CardHead } from "./CardHead";
import styles from "./settings.module.css";

/**
 * 01 AI processing (TRU-05): whether AI features may read this person's text, and by which providers. Withdrawing turns them
 * off and keeps everything saved. Turning them back on means agreeing again to the current list, so the consent sheet is
 * shown, never a bare switch: an agreement can only cover a list the person has seen.
 */
export function AiCard() {
  const api = useApi();
  const queryClient = useQueryClient();
  const ai = useAiConsent();
  const withdraw = useMutation({
    mutationFn: () => withdrawAiProcessing(api),
    onSuccess: (me) => queryClient.setQueryData(authKeys.me, me),
  });
  const { gate, consent } = ai;
  const on = gate === "ready";
  const tag =
    gate === "loading" ? null : on ? (
      <Tag tone="ok">On</Tag>
    ) : gate === "providers_changed" ? (
      <Tag tone="warn">Agree again</Tag>
    ) : gate === "ai_disabled" ? (
      <Tag>Not set up</Tag>
    ) : (
      <Tag tone="bad">Off</Tag>
    );

  return (
    <>
      <CardHead id="ai" aside={tag} />
      {gate === "loading" ? (
        ai.error ? (
          <ErrorState what="Could not load the AI processing settings." error={ai.error} onRetry={() => void ai.refetch()} />
        ) : (
          <p role="status" className={styles.mut}>
            Loading.
          </p>
        )
      ) : gate === "ai_disabled" ? (
        <AiOffNotice reason="ai_disabled" />
      ) : (
        <>
          {on && consent?.granted_at && (
            <p className={styles.tx}>
              You agreed on <LocalTime iso={consent.granted_at} />.
              {ai.providers.length > 0 && (
                <>
                  {" "}
                  Providers:{" "}
                  {ai.providers.map((provider, index) => (
                    <span key={provider.name}>
                      {index > 0 && ", "}
                      <Link href="/trust">{provider.name}</Link>
                    </span>
                  ))}
                  .
                </>
              )}
            </p>
          )}
          {gate === "consent_required" && withdraw.isSuccess && (
            <p role="status" className={styles.tx}>
              AI processing is withdrawn. AI features are off.
            </p>
          )}
          <p className={styles.mut}>
            {on
              ? "AI features can read your resume and help with your record. Withdrawing turns them off; what you saved stays."
              : "AI features are off. Search, your record and everything already saved still work."}
          </p>
          {withdraw.isError && (
            <p role="alert" className={styles.err}>
              {describeFailure(withdraw.error)}
            </p>
          )}
          {on && (
            <div className={styles.row}>
              <Button size="sm" isPending={withdraw.isPending} onPress={() => withdraw.mutate()}>
                <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.icon15}>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
                Withdraw
              </Button>
              <TrustLink />
            </div>
          )}
          {!on && (
            <>
              <AiConsentSheet />
              <div className={styles.row}>
                <TrustLink />
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

function TrustLink() {
  return (
    <Link href="/trust" className={styles.lnk}>
      What is sent, and to whom <ArrowRightGlyph />
    </Link>
  );
}
