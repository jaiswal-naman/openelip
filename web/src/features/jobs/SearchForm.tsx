"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { SearchGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { MAX_QUERY_LENGTH, type SearchParams, searchHref } from "./jobs";
import styles from "./jobs.module.css";

const INPUT_ID = "job-q";

/**
 * The words typed in the search bar but not searched yet, so a filter changed first keeps them (the page re-renders on
 * every change of the address, which would clear the box). Null when the bar is not on the page.
 */
export function typedQuery(): string | null {
  const input = typeof document === "undefined" ? null : document.getElementById(INPUT_ID);
  return input instanceof HTMLInputElement ? input.value.trim().slice(0, MAX_QUERY_LENGTH) : null;
}

/**
 * The search bar (design .sbar). It is a plain GET form, so it works as a link even before scripts load: the filters ride
 * along as hidden fields. With scripts it pushes the same URL through the router. The URL is the state: reload, share and
 * the back button all work.
 */
export function SearchForm({ params }: { params: SearchParams }) {
  const router = useRouter();

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH);
    router.push(searchHref(params, { q }));
  }

  return (
    <form action="/jobs" method="get" role="search" aria-label="Search open jobs" onSubmit={search} className={styles.sbar}>
      <SearchGlyph className={styles.sbarIcon} />
      <label htmlFor={INPUT_ID} className="sr-only">
        Search open jobs
      </label>
      <input
        id={INPUT_ID}
        name="q"
        type="search"
        defaultValue={params.q}
        maxLength={MAX_QUERY_LENGTH}
        placeholder="Role, skill or company"
        className={styles.sbarInput}
      />
      {params.country !== null && <input type="hidden" name="country" value={params.country} />}
      {params.remote !== null && <input type="hidden" name="remote" value={String(params.remote)} />}
      {params.source !== null && <input type="hidden" name="source" value={params.source} />}
      <Button type="submit" variant="primary">
        Search
      </Button>
    </form>
  );
}
