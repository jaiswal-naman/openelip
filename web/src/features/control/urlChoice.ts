"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * One choice kept in the address (FRONTEND_UI 2.2: every view is a URL), for the costs and evals screens: read once from
 * `?name=`, then held in state and written back with history.replaceState, so a switch never waits on the server and the
 * back button and a shared link still land on the same view. A value that is not allowed reads as the fallback.
 */
export function useUrlChoice(name: string, allowed: readonly string[], fallback: string): [string, (next: string) => void] {
  const search = useSearchParams();
  const asked = search.get(name);
  // The raw value is kept, and checked on each render: the allowed values can arrive after the first one (models from data)
  const [value, setValue] = useState(asked ?? fallback);
  const shown = allowed.includes(value) ? value : fallback;
  const choose = (next: string) => {
    setValue(next);
    const url = new URL(window.location.href);
    if (next === fallback) url.searchParams.delete(name);
    else url.searchParams.set(name, next);
    window.history.replaceState(window.history.state, "", url);
  };
  return [shown, choose];
}
