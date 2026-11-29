import { describe, expect, it } from "vitest";
import { evidence, matchView } from "@/features/matches/testing";
import { approvalHref, approvalLine, greeting, homeDate, previousDay, reasonTone, requiredFit, suggestedQuestions } from "./home";

describe("requiredFit", () => {
  it("counts only required items, and only a met verdict as met", () => {
    const rows = evidence(); // two required met, two preferred
    rows.push({ ...rows[0], requirement: { ...rows[0].requirement, id: 15 }, verdict: "partly_met" });
    rows.push({ ...rows[0], requirement: { ...rows[0].requirement, id: 16 }, verdict: "no_evidence" });
    expect(requiredFit({ evidence: rows })).toEqual({ met: 2, total: 4 });
  });

  it("is 0 of 0 for a role with no required items, so no bar is invented", () => {
    expect(requiredFit({ evidence: [] })).toEqual({ met: 0, total: 0 });
  });
});

describe("greeting", () => {
  it("follows the hour in the person's time zone", () => {
    const at = new Date("2026-11-28T14:00:00Z");
    expect(greeting(at, "UTC")).toBe("Good afternoon.");
    expect(greeting(at, "Asia/Kolkata")).toBe("Good evening."); // 19:30
    expect(greeting(at, "America/Los_Angeles")).toBe("Good morning."); // 06:00
  });

  it("falls back to the browser's clock for a time zone it does not know", () => {
    expect(["Good morning.", "Good afternoon.", "Good evening."]).toContain(greeting(new Date(), "Not/AZone"));
  });
});

describe("dates", () => {
  it("writes the day as the design does, and steps back one day across a month", () => {
    expect(homeDate("2026-11-28")).toBe("Saturday, Nov 28");
    expect(previousDay("2026-12-01")).toBe("2026-11-30");
  });
});

describe("screened-out colours", () => {
  it("gives the design's four reasons their colours and still colours a reason the design never drew", () => {
    expect(reasonTone("required_not_met", 0)).toBe("red");
    expect(reasonTone("weak_fit", 1)).toBe("accent");
    expect(reasonTone("not_scored", 2)).toBe("grey");
    expect(reasonTone("below_daily_cap", 3)).toBe("green");
    expect(reasonTone("not_retrieved", 4)).toBeTruthy();
  });
});

describe("suggestedQuestions", () => {
  it("asks only what the day's data can back", () => {
    const gapped = matchView({ evidence: evidence().map((row) => ({ ...row, verdict: "no_evidence" as const })) });
    expect(suggestedQuestions([matchView(), gapped], 45)).toEqual([
      "Which of today's matches fits my record best?",
      "What is missing from my record for Initech Demo?",
      "Why were 45 roles screened out?",
    ]);
    expect(suggestedQuestions([], 0)).toEqual([]);
  });
});

describe("approvals", () => {
  it("says what waits and opens the tab that shows it", () => {
    expect(approvalLine({ kind: "submit_application" })).toBe("Application packet is ready for review");
    expect(approvalHref({ kind: "submit_application", campaign_id: "c1" })).toBe("/app/campaigns/c1?tab=packet");
    expect(approvalHref({ kind: "send_follow_up", campaign_id: "c1" })).toBe("/app/campaigns/c1?tab=follow-ups");
    expect(approvalHref({ kind: "submit_application", campaign_id: null })).toBeNull();
  });
});
