"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { type DismissReason, type FeedbackBody, giveFeedback } from "@/features/matches/queries";
import { useApi } from "@/lib/api/context";

type State = { isSaved: boolean; isDismissed: boolean; hasProposal: boolean };

/** What each kind of feedback leaves behind, before the server answers. Undismiss leaves the match neither dismissed nor saved. */
function optimistic(state: State, kind: FeedbackBody["kind"]): State {
  if (kind === "save") return { isSaved: true, isDismissed: false, hasProposal: false };
  if (kind === "unsave") return { ...state, isSaved: false, hasProposal: false };
  if (kind === "dismiss") return { isSaved: false, isDismissed: true, hasProposal: false };
  return { isSaved: false, isDismissed: false, hasProposal: false };
}

/**
 * Save, unsave, dismiss and undismiss for one match (MAT-08). They are the person's own and reversible, so the control
 * changes at once and goes back, with the failure said in words, if the server refuses (FRONTEND_UI 4.9). A dismissal can
 * come back with a proposed record change; that changes nothing until the person confirms it on their record. Undo after
 * Dismiss is the API's `undismiss`.
 */
export function useMatchFeedback(decisionId: string, initial: { is_saved: boolean; is_dismissed: boolean }) {
  const api = useApi();
  const [state, setState] = useState<State>({ isSaved: initial.is_saved, isDismissed: initial.is_dismissed, hasProposal: false });
  // A failed dismissal is told to the dialog that asked for it, which is still open; every other failure is kept here.
  const [failure, setFailure] = useState<unknown>(null);
  const send = useMutation({
    mutationFn: (body: FeedbackBody) => giveFeedback(api, decisionId, body),
    onMutate: (body) => {
      const before = state;
      setFailure(null);
      setState(optimistic(state, body.kind));
      return { before };
    },
    onError: (error, body, context) => {
      if (context) setState(context.before);
      if (body.kind !== "dismiss") setFailure(error);
    },
    onSuccess: (result) => setState({ isSaved: result.is_saved, isDismissed: result.is_dismissed, hasProposal: result.proposal_event_id !== null }),
  });

  return {
    ...state,
    isPending: send.isPending,
    error: failure,
    toggleSave: () => send.mutate({ kind: state.isSaved ? "unsave" : "save" }),
    undismiss: () => send.mutate({ kind: "undismiss" }),
    /** Resolves when the server has recorded it, so the dialog can close; rejects with the failure, so it can say so. */
    dismiss: (reason: DismissReason, comment: string) =>
      send.mutateAsync({ kind: "dismiss", reason, comment: comment.trim() === "" ? null : comment.trim() }),
  };
}
