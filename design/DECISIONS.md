# Owner decisions on the redesign (29 Nov 2026)

These settle the conflicts listed at the end of REDESIGN_PLAN.md. They override the design where they differ.

1. Today's "Needs you" cards: the button is **Review packet**, which opens the packet; approval happens there, on content the person has seen.
2. Background motion: the drifting background glows stay **always on, with no reduced-motion restriction** (owner's explicit choice). Other motion (rise-in, hover lifts) still follows prefers-reduced-motion.
3. Company marks: use each company's **official logo**, fetched server-side from the company's own website (favicon / apple-touch-icon / site logo), stored once, and served from our own origin; browsers never call a third-party logo service. If none is found, a round badge with the company's initial. Badge is a 30px white circle with a hairline border.
4. Delete account: **local mode** (one owner, no sign-in) confirms by typing DELETE, no email; **server mode** keeps the emailed six-digit code.
5. Why not: list **every reason that occurs**, never a fixed set of four.
6. Search ⌘K is a real **command bar**: pages, live job search, matches, applications/campaigns, record facts, and quick actions (Ask the agent, switch theme, start onboarding).
7. Layout choices: use the match overview from 04-match-detail; keep the consent screen from the onboarding steps (00-onboarding-02).
8. Font: Instrument Sans (SIL OFL 1.1) via next/font/google at build time, with a NOTICE line.
