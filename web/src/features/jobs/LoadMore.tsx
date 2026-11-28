"use client";

import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/States";

const PlusGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/**
 * The next page of a search, by the API's cursor (FRONTEND_UI 3.23). The rows already loaded stay on screen whatever
 * happens here: a failed page shows what failed, in the words for its error code, and Retry asks for that page again.
 */
export function LoadMore({ isPending, error, onLoad }: { isPending: boolean; error: Error | null; onLoad: () => void }) {
  if (error !== null) return <ErrorState what="Could not load more jobs." error={error} onRetry={onLoad} />;
  return (
    <Button variant="secondary" size="sm" isPending={isPending} onPress={onLoad}>
      <PlusGlyph />
      Load more
    </Button>
  );
}
