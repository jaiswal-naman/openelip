# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences with equal weight (owner decision, 2026-11-23), each running their own copy of OpenElip on their own computer:

- **Job seekers**: one person running their own job search. They decide which jobs to pursue, read the evidence behind each match, approve what the agents prepare, and watch their campaigns.
- **Employers**: a person or small team hiring. They describe roles, read shortlists of candidates who said yes, ask questions, and answer every introduction.

One install has one owner, who can use both sides. There is no sign-in: opening the app on that computer is the identity.

## Product Purpose

An open-source, self-hosted agent hiring marketplace that does the work behind the job list and shows its evidence. It imports real postings from employers' public job boards, matches them to the person's career record, tailors resumes without inventing anything, and runs campaigns in which a crew of agents researches the company, prepares the application packet and drafts follow-ups. Success: the person spends their time deciding, not searching or typing, and can check every claim the system makes.

## Positioning

**An agent crew you supervise.** Agents research, draft and follow up; nothing leaves the system until the owner approves it (the Guardian holds every outward action; an undo window covers follow-ups; the system never submits an application on its own). Private and local underneath: the record, jobs and history stay on the owner's machine, and model calls use the owner's own API key or a local model.

## Operating Context

- Installed with one `docker compose up`; used at http://localhost:8080 in the owner's browser, desktop first, phone width supported.
- First launch: the app opens straight on Today with every section open. A Get started card there asks for the two things that turn the agents on, a model API key and a resume with its hard constraints, and goes away once both are done; nothing stands in the way before that.
- Daily ritual: Today (decisions waiting, then what was done since last time), the morning brief by email.
- Surfaces (as built in the redesign of 2026-11-29; every screen in [docs/FRONTEND_UI.md](docs/FRONTEND_UI.md) section 3): Today (greeting, fit across today's five, screened out, needs you, suggested questions and the ask box; then Decisions, Matches and Why not views), the Agent page (the chat agent: ask with sources), Jobs search and job pages, Match detail (Overview, Evidence, Job text, Constraints), Tailored resumes, Applications (campaign board or list, recorded applications), Campaigns (one header; Timeline, Packet, Dossier, Crew, Prep, Follow-ups), Your record (Facts, Constraints, Preferences, Documents, Change log), Onboarding (seven steps) and model-key setup, Agent runs, Flight recorder, Costs, Evals (the scoreboard), Hiring desk (Roles, Answers, Team; intake and shortlist), Trust (what is sent where, with each provider's terms), Settings (six numbered sections).
- Navigation: a sidebar in four groups, Job search (Today, Applications, Jobs, Your record), Agents (Agent, Agent runs, Flight recorder), Hiring (Roles, Answers, Team) and Control (Costs, Evals, Trust, Settings), with the dark-mode switch and, in local mode, the model-key cell at its foot; on a phone a header and a bottom tab bar (Today, Applications, Jobs, Record). **⌘K** opens a command bar that jumps to any page and searches jobs, today's matches, campaigns and applications, and record facts, with quick actions (ask the agent, switch theme, start onboarding).

## Capabilities and Constraints

- Hard constraints are enforced in the database before any model sees a job; held-back jobs are listed with the reason.
- Every verdict, dossier sentence and resume edit cites its exact source line; missing evidence is labelled "No evidence", unknown values "Unknown" or "Not stated", never blank or guessed.
- Model features need the owner's key (or a local model server); without one the app says so (`ai_disabled`). A model is used whether or not an evaluation has measured it, and no accuracy is claimed for it: no live gold-set run exists. Real-model runs of the whole flow were made on 27 and 28 November 2026 (docs/TESTING.md).
- Cost per campaign is metered against a budget (default USD 0.75) and shown.
- Built with Next.js 16, React 19, React Aria Components, CSS Modules with one tokens file; no UI kit dependency. The Agent page's vendored chat module adds `lucide-react` icons and `react-markdown`. Type is Instrument Sans (SIL Open Font License 1.1, see NOTICE), served by the app itself.
- Companies appear with their official logo, fetched by the server from the company's own website, re-encoded and served from this app's own origin; the browser never calls a logo service. With no logo, a round badge shows the company's initial.
- Deleting the account: in local mode the owner confirms by typing DELETE (no email is involved); in server mode an emailed six-digit code confirms it.
- Undecided: final public product name (OpenElip is a working name read from one constant).

## Brand Commitments

- Name shown as OpenElip (working name).
- Required footer line on every surface: "Independent open-source project. Not affiliated with Elip."
- Voice: plain, exact, honest about limits; numbers only from records; replay results are labelled wiring checks, never model quality.

## Evidence on Hand

- Invented demo data (company "Initech Demo", postings labelled "Demo posting (invented)") seeded by `python -m app.cli demo seed-campaign`.
- Real measurements in README (71 boards, 11,357 postings ingested on 22 Nov 2026; matching benchmark ndcg@5 with labels drafted by an agent, review pending).
- No testimonials, customers, users, or model-quality results exist; none may be shown.

## Product Principles

1. The person decides: the interface prepares, the owner approves, nothing outward fires from a default or a timer.
2. Evidence is one click away: every claim carries its source or an explicit "No evidence".
3. Decisions before lists: each screen opens with what needs the person.
4. Nothing happens silently: every agent step is visible in the timeline and the recorder, including blocked ones.
5. Unknown is shown as unknown.

## Accessibility & Inclusion

WCAG 2.2 AA; automated axe checks run on every screen in both light and dark themes; full keyboard operation (React Aria); reduced motion respected for rise-in, hover lifts and the live dot, while the slow background drift stays on by the owner's choice (design/DECISIONS.md 2); reduced transparency gives solid surfaces.
