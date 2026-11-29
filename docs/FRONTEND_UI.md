# Front-end and user interface design

| | |
|---|---|
| Status | Draft for review; sections 2.3, 3, 5 and 8 describe the interface redesign as built (2026-11-29) |
| Date | 2026-11-22, updated 2026-11-29 |
| Scope | The web app in `web/`: information architecture, every screen, interaction patterns, design system, content rules, accessibility, responsive behaviour, front-end architecture, budgets, testing and requirement traceability |
| Not in scope | Endpoint contracts (`API.md`), tables (`DATA_MODEL.md`), agent internals (`AI_SYSTEM.md`), backend flows (`ARCHITECTURE.md`) |
| Binding inputs | `OVERVIEW.md` (routes, entities, API groups, invariants), `REQUIREMENTS.md` (v1 ids), the design review (final vocabulary, routes and resolutions; it wins where this document once differed) |

OpenElip is a working name. The interface reads the product name from one constant so the public name can change in one place. The project is independent and not affiliated with Elip.

**About example content.** Every name in the wireframes below (Acme Co., Globex, Initech, Candidate A, Candidate B) is invented example content. Numbers in wireframes are placeholders that show layout, not measurements.

## Decisions at a glance

| Area | Decision | Why, in one line |
|---|---|---|
| Framework | Next.js 16.4 App Router, React 19.3, TypeScript strict | Fixed by OVERVIEW.md; current stable lines verified below |
| Styling | CSS Modules plus one global `tokens.css` of custom properties: the frosted-glass system of the owner's approved redesign, light and a black-and-silver dark (section 5) | The design's values port directly to CSS variables; zero added dependencies |
| Component primitives | React Aria Components | Accessible table, grid list, menu, dialog, radio group and tabs from one library |
| Server state | TanStack Query v5 on the client; Server Components for first paint | Cache, invalidation from live events, optimistic updates with rollback |
| API client | `openapi-typescript` types plus `openapi-fetch`, generated from the FastAPI schema | Typed calls with no hand-written client |
| Forms | React 19 `<form action>` with `useActionState`, native constraint validation, server errors mapped to fields | The API (Pydantic) is the single source of validation truth |
| Live updates | One native `EventSource` per tab on the per-user stream, plus one per chat reply; events update or invalidate queries | The browser's built-in client sends the session cookie and resumes after a drop |
| Charts, diffs, icons | Hand-written SVG charts in `components/charts` (segment meter, donut, ring, share bar, bar chart), a small word-level diff, the design's own line icons plus vendored Lucide icons | Each is under a hundred lines; no library earns its weight. The one exception is the Agent page's vendored chat module (`features/agent/chat-module/`), which brings `lucide-react` icons and `react-markdown` with `remark-gfm` for the answer |
| Tests | Vitest and Testing Library, Playwright, `@axe-core/playwright`, Playwright screenshots | One end-to-end tool for flows, accessibility and visual regression |

---

## 1. Design principles

Each principle is stated with the rule it imposes on screens. A design review checks the rules, not the slogans.

| Principle | What it means on screen | Rule a reviewer can check |
|---|---|---|
| Evidence is always one click away | Every claim the system makes (a verdict, a Twin answer, a resume edit, a dossier sentence, a number) carries a citation chip that opens the source | No claim text renders without a citation chip or an explicit "No evidence" label |
| Decisions before lists | A signed-in screen opens with what needs the person, then what was done, then everything else | The first focusable item on `/app/today`, `/hire/answers` and `/hire/shortlist/[roleId]` is a decision or an owed answer when one exists |
| Nothing happens silently | Every agent action appears in "what was done", in the campaign timeline and in the flight recorder; blocked actions are shown, not hidden | Each action type in the autonomy dial has a visible trace on at least one screen |
| Unknown is shown as unknown | Missing values are named ("Not stated", "No evidence", "Unknown", "Not measured yet"), never blank, zero or guessed | No component accepts `null` without a declared unknown label |
| Density with calm | Tables, mono labels and tight rows carry a lot of information; calm comes from one accent per view, no motion that loops, no badges that shout | At most one primary (filled) button per card and one accent element per view region |
| The person decides | The interface prepares; outside actions need the candidate's approval unless the candidate chose otherwise where allowed, and follow-up emails also wait in an undo window; the system never submits an application | No outgoing action fires from a default, a timer or a page load |
| Numbers come from records | A quality or performance number resolves to a recorded eval run; a cost, count or timing from the ledgers is labelled as measured operational data (invariant 8) | Every metric component takes a source reference prop and renders "Not measured yet" without one |

---

## 2. Information architecture

### 2.1 Surfaces and audiences

| Surface | Routes | Audience | Job |
|---|---|---|---|
| Public pages | `/`, `/jobs`, `/trust`, `/sign-in`, `/unsubscribe` | Anyone | Explain the product honestly, search the job index without an account, list providers and sub-processors, sign in, unsubscribe |
| Candidate app | `/onboarding`, `/app/*` | Every signed-in account (every account is a candidate) | Make decisions, read evidence, watch campaigns, own the record |
| Hiring desk | `/hire/*` | Organization members (role `member`, `admin` or `owner`) | Describe roles, read said-yes shortlists, ask Twins, answer every introduction |
| Mission control | `/control/*` | Every signed-in person, own data only; the eval scoreboard is readable by any signed-in user | Watch one's own agents, replay one's own steps, see one's own cost, read the scoreboard |

There is no operator or admin web view in v1. The instance operator (the person who runs an installation) works only through the command line and configuration, and has no access to candidate content. Instance-wide views are deferred to v2 (owner decision G8). In this document "the Operator role" always means the crew member that prepares application packets.

| Role (as agreed in the design review) | What the web app offers |
|---|---|
| Candidate | The candidate app and mission control for their own data |
| Organization member | The hiring desk for that organization |
| Organization admin | As member, plus members and organization agent tokens on `/hire/team` |
| Organization owner | As admin; the last owner cannot be removed |
| Agent token | No web access; tokens are accepted only at `/mcp` |
| Instance operator | No web access; command line and configuration only |

### 2.2 Route map

The route list is the one in OVERVIEW.md, as updated by the design review. Five routes (`/sign-in`, `/onboarding`, `/app/matches/[id]/tailor`, `/hire/team`, `/unsubscribe`) were first proposed by this document and are now canonical.

**As built** (`web/src/app/`): every route below exists except `/app/twin` and `/hire/conversations`, which are design only.

| Route | Surface | Purpose | Requirements |
|---|---|---|---|
| `/` | Public | What the product does, honest status, links to `/jobs` and `/trust` | DOC-01 (statement of independence), EVL-05 |
| `/jobs` | Public | Search open jobs with source and last-verified time | IDX-04, IDX-05, IDX-06 |
| `/jobs/[id]` | Public | One job: fields, source and verified-open time, requirements with highlighted spans | IDX-05, IDX-06, IDX-08 |
| `/trust` | Public | Model providers, sub-processors, data handling, invariants | TRU-04, PLT-05, TRU-05 |
| `/sign-in` | Public | Emailed one-time code | PLT-02 |
| `/unsubscribe` | Public | One-click brief unsubscribe from an email link | BRF-03 |
| `/onboarding` | Candidate | AI processing consent, resume upload, fact confirmation, constraints, preferences, time zone, first matches | TRU-05, REC-01 to REC-04, REC-06, REC-07 |
| `/app/today` | Candidate | Morning brief: decisions, introductions, what was done, today's matches, "why not" tab | BRF-01, BRF-02, MAT-02, MAT-06, MAT-07, HIR-04, TWN-02 |
| `/app/matches/[id]` | Candidate | Overview, evidence, job text and constraints tabs; save, dismiss and undo, start campaign | MAT-03 to MAT-05, MAT-07, MAT-08, CMP-01 |
| `/app/matches/[id]/tailor` | Candidate | Tailoring diff review and export | TLR-01 to TLR-03 |
| `/app/campaigns` | Candidate | Campaign board | CMP-01, CMP-07, APP-01 |
| `/app/campaigns/[id]` | Candidate | Timeline, packet, dossier, crew, prep, follow-ups, pause and cancel | CMP-02 to CMP-05, CMP-07, APP-02, GRD-04 to GRD-07 |
| `/app/record` | Candidate | One-page record with change log | REC-02 to REC-05, CHT-03 |
| `/app/twin` (not built) | Candidate | Twin topics, questions waiting for the candidate, every question and answer | TWN-02 to TWN-04 |
| `/app/settings` | Candidate | Autonomy dial, brief, introductions and blocked employers, agent tokens, privacy, theme | GRD-01, BRF-03, HIR-07, NET-01, NET-03, TRU-01 to TRU-03, TRU-05, UI-03 |
| `/app/settings/deleted` | Candidate | Confirmation after account deletion; no session needed | TRU-02 |
| `/app/agent` | Candidate | Ask the agent, with sources; `?q=` sends a first question (section 3.11) | CHT-01 to CHT-04 |
| `/setup` | Local mode | Choose the model provider and save the key (section 3.2) | PLT-05 |
| `/local-session` | Local mode | Opens the owner's session with no sign-in (section 3.1) | PLT-02 |
| `/hire/roles/new` | Hiring desk | Start a role: title and description, saved as a draft | HIR-02 |
| `/hire/roles` | Hiring desk | Roles list, organization setup when none exists | HIR-01, HIR-02, HIR-06 |
| `/hire/roles/[id]` | Hiring desk | Role intake, confirmed requirements, pay range, anonymous preview, publish and close | HIR-02, HIR-03 |
| `/hire/shortlist/[roleId]` | Hiring desk | Candidates who accepted, with the shared preview; answer each | HIR-05, HIR-06, HIR-08, TWN-01 |
| `/hire/conversations` (not built) | Hiring desk | Ask a candidate's Twin | TWN-01, TWN-02 |
| `/hire/answers` | Hiring desk | Answer clock | HIR-06 |
| `/hire/team` | Hiring desk | Create organization, members, organization agent tokens | HIR-01, NET-01, NET-02 |
| `/control/runs` | Mission control | The person's own agent runs, including the nightly match run | GRD-06, GRD-02 |
| `/control/recorder` | Mission control | Step-by-step replay of the person's own runs with evidence, checks and cost | GRD-03, GRD-02, CHT-04, NET-03, TRU-03 |
| `/control/evals` | Mission control | Scoreboard of recorded eval runs only, for any signed-in user | EVL-01 to EVL-05 |
| `/control/costs` | Mission control | The person's own model cost per campaign and per month | GRD-05, PLT-04 |

State that belongs in the URL instead of a new route, as built: Today's views (`/app/today?view=decisions|matches|why-not`, `&date=`, `&sort=fit`) and the open decision or introduction (`?decision=<id>`, so an email link can open it); onboarding's step (`/onboarding?step=…&doc=…&kind=…`); match tabs and the selected requirement (`/app/matches/[id]?tab=evidence|job|constraints&req=<id>`); job tabs and requirement (`/jobs/[id]?tab=desc|facts&req=<ordinal>`); job search (`/jobs?q=&country=&remote=&source=`); the board's view and closed toggle (`/app/campaigns?view=list&closed=1`); campaign tabs (`/app/campaigns/[id]?tab=timeline|packet|dossier|crew|prep|follow-ups`); record tabs (`/app/record?tab=…`); settings sections (`/app/settings?section=ai|brief|intro|auto|export|delete`, or `#s-<id>`); the recorder (`/control/recorder?campaign_id=|run_id=&step=`); costs (`/control/costs?by=&model=`); evals (`/control/evals?tab=gold|wind&suite=`). Default values are left out of the address.

### 2.3 Navigation model

As built in the interface redesign of 2026-11-29 (`web/src/components/shell/`). Breakpoint: 64rem (1024 px at a 16 px root).

**Desktop (64rem and wider).** One frosted window (section 5.1) holds a sidebar 228 px wide (`--register-w`) and the main panel. The sidebar stays in view while the page scrolls. From the top:

1. The brand (mark and `PRODUCT_NAME`), linking to `/app/today` in local mode and to `/` in server mode.
2. **Search ⌘K**, a button that opens the command bar (section 3.26). Signed in only.
3. Four groups, each with a small uppercase label. The hiring group appears for organization members, and always in local mode.

| Group | Items (route) |
|---|---|
| Job search | Today (`/app/today`, with a red count of pending approvals when above zero), Applications (`/app/campaigns`), Jobs (`/jobs`), Your record (`/app/record`) |
| Agents | Agent (`/app/agent`), Agent runs (`/control/runs`, with a live dot while a run is `running`), Flight recorder (`/control/recorder`) |
| Hiring | Roles (`/hire/roles`), Answers (`/hire/answers`), Team (`/hire/team`) |
| Control | Costs (`/control/costs`), Evals (`/control/evals`), Trust (`/trust`), Settings (`/app/settings`) |

Signed out, the sidebar lists only Jobs and Trust.

4. At the foot: the **theme switch** (a moon and "Dark mode" in light, a sun and "Light mode" in dark, and a small two-state switch; section 5.2); in local mode the **Model key** cell (`openai ···a1b2` with a live dot when a key is set, "Not set. Add one" otherwise, linking to `/setup`); in server mode the account menu.

The Today count and the live dot come from `GET /v1/approvals?status=pending` and `GET /v1/control/runs?status=running&limit=1` (refetched every 30 s). The active item carries `aria-current="page"`.

**Phone and tablet (below 64rem).** There is no window and no sidebar:

- A **header** with the brand and round icon buttons: the theme button (moon or sun, "Switch to dark mode" / "Switch to light mode"), Agent runs (with the live dot), Settings, and **Menu**, which unfolds the whole sidebar list (search, groups, theme switch, model key) under the header. Escape closes it and returns focus to Menu; following a link closes it.
- The page in **one frosted sheet** (radius 24 px).
- A fixed **bottom tab bar** with four items: Today, Applications, Jobs, Record. Everything else is under Menu.

```
Desktop                                              Phone (below 64rem)
+--------------------------------------------------+ +----------------------+
| page gradient, drifting glows, grain             | | [mark] OpenElip  (o)=|
|  +---------------------------------------------+ | |----------------------|
|  | OpenElip     |                              | | | +------------------+ |
|  | [Search  ⌘K] |   main panel (radius 20)     | | | | one frosted sheet| |
|  | JOB SEARCH   |   centred column, 1040 px    | | | |                  | |
|  |  Today    (2)|   (820 px on Home and        | | | |                  | |
|  |  Applications|    onboarding)               | | | +------------------+ |
|  |  Jobs        |                              | | |----------------------|
|  |  Your record |                              | | | Today Appl Jobs Rec  |
|  | AGENTS ...   |                              | | +----------------------+
|  | CONTROL ...  |                              | |
|  | (moon) Dark mode    [ o]                     | |
|  | Model key openai ···a1b2                     | |
|  +---------------------------------------------+ |
+--------------------------------------------------+
```

The footer line "Independent open-source project. Not affiliated with Elip." sits under every page; Today writes its own line, which also says where its answers come from.

The design's surface switcher, the floating Ask button and the five-item phone bar of the first draft of this section were not built: the sidebar groups replace the switcher, asking lives on Today's compose box, on `/app/agent` and in the command bar, and the phone bar follows the design's four items.

### 2.4 Role-based entry

```mermaid
flowchart TD
  A[Signed in] --> B{Has a confirmed record?}
  B -- yes --> T["/app/today"]
  B -- no --> C{Member of an organization?}
  C -- yes --> R["/hire/roles"]
  C -- no --> O["/onboarding"]
```

**As built.** In local mode there is no sign-in and no step in the way: `/` opens the owner's session if needed and goes straight to `/app/today` with the whole app open; a missing model key or resume is offered on Today (the Get started panel, 3.2), never asked for first. In server mode `/` is the public home page, and a signed-in page opened without a session goes to sign in and comes back.

Every account is a candidate, so the candidate app and mission control are always available; the hiring desk appears for organization members. An organization member who never intends to job-hunt is not pushed through onboarding: the candidate app shows onboarding only when they open it. Deep links always win over the default: a link to `/hire/answers` from an email lands there after sign-in.

---

## 3. Screen specifications

### 3.0 States every screen implements

To avoid repeating the same paragraph 25 times, these states are specified once. Each screen below lists only what differs. Error codes are those in `API.md` section 1.11.

| State | Behaviour |
|---|---|
| Loading | Server Components render the first paint with data, so most screens have no loading state on first visit. Client refetches show the previous data with a thin progress line at the top of the region. Skeletons appear only for regions that load after first paint, and they match the final layout so nothing shifts. |
| Empty | A sentence that says why it is empty and the one action that changes that. Never an illustration on its own. |
| Error | The region that failed shows an error panel with what failed, whether anything was lost, and a Retry button. The rest of the page keeps working. A route-level `error.tsx` catches render errors. |
| Partial | When some items fail (one match's evidence did not resolve, one step failed), the good items render and the failed ones show a labelled placeholder with the reason. |
| AI off on this server (`503 ai_disabled`) | Shown where a feature needs a model (resume extraction, requirement extraction, evidence scoring, chat, tailoring, campaigns, Twin). Text: "AI features are not set up on this server. Search and everything already saved still work." with a link to the public setup guide. Search, `/jobs`, the record and history stay available. The signed-in `capabilities` list from `GET /v1/me` lets the UI show this before a call fails. |
| AI processing not agreed (`403 consent_required`, purpose `ai_processing`) | "AI features are off because you have not agreed to AI processing." with "Review and agree", which opens the AI processing consent sheet listing the providers (TRU-05). Search, the record and history still work. |
| Other missing consent (`403 consent_required`, another purpose) | The matching consent sheet opens (introductions, agent access, brief email). |
| Conflict (`409 already_resolved`, `409 conflict`, `412 version_conflict`) | "This changed in another tab or by an agent. Showing the latest." The region refetches; nothing the person typed is discarded. |
| Signed out or session expired | `proxy.ts` (the Next.js request hook) redirects to `/sign-in?next=<path>`. An expired session mid-use (`401 unauthenticated`) opens a sign-in dialog over the page so unsaved text is kept. |
| Forbidden (`403 forbidden`) or not found (`404 not_found`) | The same page for both: "You do not have access to this, or it does not exist." with a link to the surface the person can use. |
| Live stream lost | The header indicator changes from "Live" to "Reconnecting". After 30 seconds without a connection it reads "Updates paused" with a Refresh button. Data on screen stays. |
| Demo data | When the server runs the seeded demo (DOC-02), a persistent banner reads "Demo data: every person and company here is invented." |

### 3.0a What the screens show that the backend does not support yet

The redesign was built screen by screen against the existing API (design/IMPLEMENTATION_BRIEF.md). Where the design shows something the backend cannot do, the screen leaves it out or works around it and the code carries a `TODO(backend)` comment. These are every such comment in `web/src` as of 2026-11-29:

| Where | What is missing | What the screen does meanwhile |
|---|---|---|
| `features/today/HomeView.tsx:47` | Home's Screened out donut still groups the day's held-back ledger in the browser (up to 1,000 rows). `GET /v1/decisions/counts` now exists and the Matches and Why not views use it; Home does not yet | Pages `GET /v1/decisions` and groups it |
| `features/onboarding/FactsStep.tsx:318` | Undo on a decided fact: `POST /v1/me/facts/review` cannot send a confirmed or rejected fact back to waiting | No Undo; a decision is changed on the record page |
| `features/campaigns/tabs/PacketTab.tsx:399` | Undo after approving a packet: no endpoint takes an approval back | No Undo |
| `features/record/facts.ts:10` | One stable record number: the agent's citations ("Record 5") are aliases numbered per chat session, not the record page's "Record N" ordinal | The two numbers can differ |
| `features/control/costs.ts:18` | Cost split by model: the ledger response lists model names per row, not cost per model | Model pills filter rows; cost is never re-totalled by model |

The other gaps the redesign plan listed are now served by the backend and wired into the screens: decision counts (`GET /v1/decisions/counts`), Undo after Dismiss (`undismiss`), the jobs Source filter (`source` and `meta.sources`), typed interview prep (`InterviewPrep`), "Waiting for you" on runs (`waiting_for_approval`), eval history (`/v1/control/evals/suites/{suite}/history`), structured provider terms on the public subprocessors list (`terms`), a description per task on that list (`task_purposes`), local-mode deletion by typing DELETE, and company logos (`company_logo_url`, `GET /v1/logos/{sha256}`). A `TODO(logo lane)` comment at `features/campaigns/CampaignHeader.tsx:172` is stale: the line under it already passes the campaign's `company_logo_url`.

### 3.1 Sign-in (`/sign-in`)

**Purpose.** Sign in with an emailed one-time code (PLT-02), in server mode. **Who.** Anyone. **Data.** `POST /v1/auth/codes`, then `POST /v1/auth/sessions` with `{email, code, timezone}`. The session is an `HttpOnly` cookie that lasts 30 days from last use and at most 90 days in total; sign-out revokes it. **Route state.** `?next=` (checked by `safeNextPath`; the default landing is `/jobs`). Someone already signed in goes straight to `next`; in local mode the page redirects to `/local-session?next=…`.

**Layout.** A title block "Sign in" with "We will email you a one-time code. There is no password.", and the note "The first time you sign in with an address, that creates your account."

- Step 1: "Email" and "Send code". The form always moves on to step 2, so the page never says whether an address has an account.
- Step 2: "Code sent to **{email}**. It is valid for {time}." The "Code" field ("Six digits. Pasting is fine.", `inputmode="numeric"`, `autocomplete="one-time-code"`) and "Sign in". "Resend in m:ss" during a 45 s cooldown, then "Send a new code"; "Use a different email".

**After sign-in.** With the default `next` and at least one organization, the page reads `GET /v1/me/record`: no facts lands on `/hire/roles`, otherwise on `next`.

**States.** "Enter your email address." / "Enter a valid email address."; "Enter the six digits from the email."; a wrong code with "N tries left."; "That code can no longer be used. Send a new one."; `429 rate_limited` with the wait. **Requirements.** PLT-02, WCAG 3.3.8 (pasting is allowed; no cognitive test).

**Local mode: `/local-session`.** There is no sign-in. The page shows "Opening your workspace.", calls `POST /v1/auth/local` with the browser's time zone, then reloads to `?next=`. On failure: "Could not open your workspace" and "Try again".

### 3.2 Onboarding (`/onboarding`) and model setup (`/setup`)

**Purpose.** Turn a resume into a confirmed record, set the rules, and reach the first matches in one sitting. **Who.** A candidate without a confirmed record. **Data.** `GET /v1/privacy/subprocessors` and `PATCH /v1/me` (consent, time zone), `/v1/me/documents`, `/v1/me/facts`, `/v1/me/constraints`, `/v1/me/preferences`, `GET /v1/matches`. **Route state.** `?step=consent|upload|facts|constraints|preferences|matches` (default `consent`), `&doc=<uuid>` for the resume being read, `&kind=experience|skills|education|other` for the facts sub-tab.

**Shared head.** Eyebrow "Setting up your career record", the step title as `h1` ("AI processing", "Upload your resume", "Check what we read", "Your hard constraints", "Your preferences", "Time zone and first matches") and "Next: {next title}". Under it the **seven-step indicator** (`Steps`, section 5.7): Get started (links to `/app/today`), AI consent, Resume, Facts, Constraints, Preferences, First matches. Done steps show a green check and link back; the current one has `aria-current="step"`. The facts and preferences steps use the wide column, the others the 820 px column.

```mermaid
flowchart LR
  G[Get started on Today] --> A[AI consent]
  A --> U[Resume]
  A -. Not now .-> C
  U --> F[Facts]
  U -. Skip .-> C
  F --> C[Constraints]
  C --> P[Preferences]
  P --> M[First matches]
```

**AI consent (TRU-05).** The design's consent screen (owner decision 7). Before agreeing: "To read your resume and help with your record, this installation sends text to the AI model providers below. Nothing is sent until you agree.", each provider with "Receives" and "Used for", then "Agree" and "Not now". After agreeing: an "Agreed" tag, "You agreed to AI processing on {time}. You can withdraw this in Settings at any time.", the date, and "Withdraw" linking to `/app/settings?section=ai`. A changed provider list asks again ("…for a different list of providers. Agree again…"). With no model on the server: the AI-off notice and "Continue without AI". "Not now" and the skips land on the constraints step, which explains why the resume was not read.

**Resume.** A drop zone that is a button, "Choose a PDF or DOCX, up to 10 MB", "or drop the file here. Text a person cannot see on the page is removed, and you are shown what it said.", and "Skip this step". `POST /v1/me/documents`, then `GET /v1/me/documents/{id}` every 2 s: "Queued" or "Reading" ("Reading text and extracting facts.", a progress line); "Not read" with "Choose another file"; "Read" with "Read {name}: N facts found, M to review.", two tiles (Facts found, To review), a meter with one bar per fact, the hidden-text panel (REC-06) and "Review the facts". Size, type, `ai_disabled` and `consent_required` errors name the limit or the reason.

**Facts (REC-01, REC-02).** Left, "To review", "Each fact shows the resume line it came from.": a segmented control by kind (Experience, Skills, Education, Other) with the count still unconfirmed (red when above zero); rows with Confirm, Fix (an inline "Correct this fact", "Save and confirm") and Reject; status tags "Needs you", "Confirmed", "Fixed", "Rejected", "Check the names and dates". Seven rows show (eighteen for skills), then "Show N more facts". Right rail: "Review progress" (one bar per fact; To review, Confirmed, Rejected), "What we read" (a **Donut** of facts by kind: Skill, Achievement, Role, Education, Project, Certification, Other), and "Confirm all remaining" ("Each one can still be changed on your record page."), which leaves facts that need checking alone. Writes go to `POST /v1/me/facts/review`. There is no Undo on a decided fact (`TODO(backend)`, section 3.0a).

**Constraints (REC-03).** "A hard constraint is a rule, enforced in code: a job that breaks it is never shown to you. …" One panel, "Rules the agent enforces", with a **SegmentMeter** "N of 7 enforced" and a row per kind in this order: Location, Remote policy, Work authorization, Salary floor, Employment type, Seniority, Excluded companies. A row shows its statement or "Not set (not enforced)". "Set" or "Edit" opens typed fields, then "Read it back" shows "We will enforce: "…". Is that right?" with Confirm and Change. A rule the API cannot enforce (`422 constraint_not_enforceable`) offers "Save as a preference instead".

**Preferences (REC-04).** Two cards, "Constraints hide" and "Preferences rank". "Add a preference" takes the text and a strength ("I would like this", "I would rather avoid this", "This is a dealbreaker"), which map onto the API's weights; a dealbreaker offers "Make this a hard constraint". "Saved preferences" lists them ("No preferences yet. Jobs will be ranked on fit alone.").

**First matches (BRF-01).** "Your brief" with a clock face at 07:00 and "Your brief arrives by 07:00 in {zone}" with "Change". "Confirm and look for my first matches" saves the time zone (`PATCH /v1/me`) and polls `GET /v1/matches` every 5 s, up to 24 times. Up to five match cards follow, then "Go to Today". Zero is valid: "Nothing in the current index meets your constraints well enough yet. …"

**`/setup` (local mode, PLT-05).** Eyebrow "Setup · Model key", `h1` "Set up your model", the same step indicator with Get started current. Stat tiles Provider and Key ("Set", "ends XXXX", or "Not set"); a row "A key ending in XXXX is in use", "Set in .env" or "Saved here". The form: provider (OpenAI, Anthropic), "API key", "Save key" (`PUT /v1/settings/model-key`), "Skip for now" ("Skip for now, explore with demo data" with the fake provider). The key never reaches the browser after saving. Outside local mode the page says it is not available.

**Get started.** In local mode Today shows a "Get started" panel, "Two things before your first match run", with the step indicator and two cards: "Add a model key" (`/setup`) and "Upload your resume and set your rules" (`/onboarding`), each marked Done once it is. Every screen is open without them; the panel goes away once both are done (`features/local/GetStarted.tsx`).

**Phone.** One column; the step indicator scrolls sideways. **Requirements.** TRU-05, REC-01 to REC-04, REC-06, REC-07, BRF-01 (time zone), PLT-05.

### 3.3 Today (`/app/today`)

**Purpose.** The morning brief: what needs the candidate, how today's matches fit, what was screened out, and the agent one question away (BRF-02, MAT-02). **Who.** Candidate. **Data.** `GET /v1/matches` (`?date=`), `GET /v1/decisions?outcome=withheld,filtered&from=&to=` (followed by cursor, at most 10 pages of 100), `GET /v1/decisions/counts?date=`, `GET /v1/briefs?limit=1` then `GET /v1/briefs/{id}`, `GET /v1/approvals?status=pending`, `GET /v1/campaigns?include_closed=false` (company names), and on the Decisions view `/v1/introductions` and `/v1/signals`. **Route state.** No `?view` and no `?decision` shows **Home**; `?view=decisions|matches|why-not` or `?decision=<id>` shows the three-view page; `?date=YYYY-MM-DD` reads another day; `?sort=fit` on the matches view.

**Home** (`features/today/HomeView.tsx`, the 820 px column):

```
+------------------------------------------------------------------+
| SATURDAY, NOV 28                                                 |
| Good evening.                                                    |
| 2 decisions need you.                                            |
|------------------------------------------------------------------|
| Fit across today's five            Required items met, per role  |
|  (A) Acme Co.   Senior Backend   [#####---]  5/8   All matches ->|
|  (G) Globex     Data Engineer    [######--]  6/8                 |
|   ■ met  □ not yet shown in your record                          |
|------------------------------------+-----------------------------|
| Screened out          Why not ->   | Needs you          2        |
|   ( donut  23 )  required not met 11|  (A) Acme Co.               |
|                  weak fit 9         |  Application packet is      |
|                  hard constraint 3  |  ready for review           |
|                                     |  [Review packet]            |
|------------------------------------------------------------------|
| * Which of today's matches fits my record best?                  |
| * Why were 23 roles screened out?                                |
| [ Ask about your matches, applications or record…          (^) ] |
+------------------------------------------------------------------+
Example content.
```

- Eyebrow: the local date ("Saturday, Nov 28"). `h1`: "Good morning.", "Good afternoon." or "Good evening." in the person's time zone. Then "Nothing needs you right now." or "N decisions need you." (pending approvals, match decisions in the latest brief, and employers' open introduction asks).
- **Fit across today's five** ("Fit across the day's five" for another date), "Required items met, per role", link "All matches". One row per match: company badge, company, title, a **SegmentMeter** (one cell per required requirement, filled when its verdict is `met`; cells keep one width across rows), "met/total", or "No required items listed". The legend says "met" and "not yet shown in your record", never "missing". Each row opens the match.
- **Screened out**, "N roles, each with a reason", link "Why not": a **Donut** captioned "screened out" with one slice per reason that occurs (owner decision 5), and a legend with each count linking to the Why not view.
- **Needs you**: a count badge ("all clear" or "N decisions"); one card per pending approval with the company badge, the company, "Application packet is ready for review" or "A follow-up is waiting for your approval", and **Review packet**, which opens the campaign's Packet tab (or Follow-ups). Approval happens there, on content the candidate has seen (owner decision 1). One line counts employers' open introduction asks ("N employers ask to introduce you; answer in the review queue.") and another the brief's match decisions waiting there; both link to the review queue (`?view=decisions`), where an ask's card and its consent sheet are.
- **Suggested questions**, built from the day's data with no model call: "Which of today's matches fits my record best?", "What is missing from my record for {company}?", "Why were N roles screened out?".
- **Compose box** "Ask your agent": sending opens `/app/agent?q=…`.
- Footer: "Answers come only from your record and today's verified jobs." and the independence statement.

**Decisions, Matches and Why not** (`features/matches/TodayView.tsx`). Tabs with counts: Decisions (waiting count, red above zero; shown when a brief exists or something waits), Matches (match count), Why not (withheld plus filtered, from `/v1/decisions/counts`). Without `?view`, the page opens on Decisions when anything waits, else on Matches. A paused brief shows "Your morning brief is paused." with "Resume brief".

- **Decisions.** A title block (Needs you, Matches, Brief: Paused, Delivered or Not yet), open introductions (`?decision=<uuid>` opens one, section 4.6), the review queue of decision cards (section 4.1), the brief's agent items and pending approvals, and "What was done since your last brief" ("Counted from your match runs."). Empty: "Your first brief arrives by 07:00 tomorrow. …" or "Nothing needs you today."
- **Matches** (MAT-02, MAT-07, IDX-05, IDX-07). "Today's five matches." with "Each role was checked open on its source today. Fit counts the required items your record already shows." A grid of cards: rank, company, location; tags for Remote or the arrangement, each unverified field ("Location unverified", "Pay not stated"), a material change, Saved, Dismissed; the "No evidence" gap line; "Verified open {time} · Source: {board}"; a ring "X of Y required met"; "Tailor resume" and "Ask". A dismissed card offers "Undo dismiss" (`undismiss`). A "Sort" control (Today's ranking, Fit) shows with more than one match. The last cell, "Today at a glance", counts Needs you, Matches, Screened out and the brief. With no model key a notice says requirement tables need one.
- **Why not** (MAT-05, MAT-06). "Why N roles didn't make it." Left, "Screened out, by reason": a donut from `/v1/decisions/counts`, one button per reason that occurs with its count and a share meter, the note "A role can carry more than one reason, so the groups add up to more than N.", and "Show all N". Right, the list for the chosen group: each row links to the job (or to the match, for `below_daily_cap`) and says "Not met: …", the constraint that filtered it, or "Not scored", plus "N no evidence". Ten rows a page ("1–10 of N roles"). A note says how many roles the latest run's constraints removed and that the ledger keeps the best-ranked sample.

**States.** No run yet: "No match run has finished for this day yet. Runs start after 03:00 in your time zone." with "See the day before". Nothing fit: "Nothing met your constraints well enough on this day." Errors per panel with Retry. **Phone.** Home's panels stack in one column; the question chips scroll sideways in one row. **Requirements.** BRF-01, BRF-02, MAT-02, MAT-05, MAT-06, MAT-07, MAT-08, IDX-05, IDX-07, CMP-03, CMP-04, HIR-04.

### 3.4 Match detail (`/app/matches/[id]`)

**Purpose.** Why a job fits, requirement by requirement, with every claim found in the job text and the resume (MAT-03, MAT-04). **Who.** Candidate. **Data.** `GET /v1/matches/{decision_id}`; on `404` or `422` the page reads `GET /v1/decisions/{id}` and shows the held decision instead ("This job no longer meets your constraints." or "This job was held back, so there is no match to open.", with the reason and "Where it fell short"). The resume text comes from `GET /v1/me/documents/{id}?include=text`. **Route state.** `?tab=evidence|job|constraints` (Overview is the default and is left out of the address) and `?req=<requirement id>`, written with `replaceState`.

**Head.** Crumbs Today / Matches / company. Eyebrow "Match · Required items checked against your record", the job title, the company badge, company and location, and the match summary. Actions: **Start campaign** (`POST /v1/campaigns`; an existing one: "You already have a campaign for this job. Open it."), Tailor resume, View posting, Save or Saved, and "Dismiss..." (a dialog "Why are you dismissing it?" with the reasons and "Anything to add? (optional)"), after which "Dismissed from today" offers **Undo** (`{"kind": "undismiss"}`). Banners: closed job, material change, and a proposed record change from a dismissal reason ("…see your record"), which changes nothing until confirmed.

**Tabs** ("Match sections"): Overview (count met/required), Evidence (count of items), Job text, Constraints (count verified/total). This is the `04-match-detail` layout for both themes (owner decision 7).

- **Overview.** "Required items met", "One segment per requirement, in posting order. Select one to read it.": the segment strip with the big count. "Posting facts", "Read from the posting": Location, Remote, Pay, Source, Verified open. "Not fully met" (or "Every required item is met") with up to five gaps and "All requirements".
- **Evidence.** "Requirements and your evidence": filters All, Met, Partly met, Not met, No evidence; the selected requirement with Previous and Next; "Your evidence" saying "From your resume", "Added by you" or "No evidence in your record".
- **Job text.** "Job text and your resume", "The posting on the left, your resume's words for the selected requirement on the right": requirement chips select a row, and both panes highlight and scroll (section 4.2).
- **Constraints.** "Your hard constraints", "Checked against what the posting states", "Edit constraints": a table (Constraint, What you set, This job) and a **ProgressRing** "Constraints verified: X of Y". An unknown value passes and is said so ("The posting does not state …, so … unverified."). No constraint set: "You have not set a hard constraint. Not set (not enforced)."

A job that violates a hard constraint never reaches this page (invariant 1). **Phone.** The tabs scroll sideways as a segmented control; requirement rows open their evidence; the job text stacks above the resume. **Requirements.** MAT-03, MAT-04, MAT-05, MAT-07, MAT-08, IDX-05, IDX-08, CMP-01.

### 3.5 Tailoring review (`/app/matches/[id]/tailor`)

**Purpose.** Review proposed resume edits for one job and export (TLR-01 to TLR-03). **Who.** Candidate. **Data.** `GET/POST /v1/tailored-resumes` (polled every 1.5 s while drafting), `POST /v1/tailored-resumes/{id}/decisions`, `…/file?format=pdf|docx`, `POST /v1/applications/packets`, `POST /v1/applications`. Only shown matches; anything else is not found.

**Layout.** Crumbs Today / company / Tailor resume; eyebrow "Tailor your resume". When ready, the summary "N edits proposed. M discarded before you saw them" and "Nothing changes in your resume until you approve it", counts (Edits proposed, Undecided, Approved edits, Discarded), a meter with one cell per edit (approved, rejected, undecided), and "Why were they discarded?" with counts by reason (TLR-02). Edit cards show numbered lines and "Supported by your record: fact N", with Approve and Reject; four show, then "Show N more edits". "Export your resume": Export PDF and Export DOCX, with the approved edits only. "Application packet", tagged "Nothing is sent": Prepare packet, the short note and answers with Copy, "Download packet PDF", and "Record that I applied".

**States.** "Tailor my resume"; "Tailoring your resume for {title}..."; failed with "Try again"; AI off, consent missing, or no resume; "Every proposed edit added something your record does not contain…"; "No edits were proposed. Your resume is unchanged." **Requirements.** TLR-01, TLR-02, TLR-03, APP-02, invariant 3.

### 3.6 Applications and the campaign board (`/app/campaigns`)

**Purpose.** Every campaign by stage, and the applications the candidate recorded (CMP-01, APP-01). **Who.** Candidate. **Data.** `GET /v1/campaigns?include_closed=`, `GET /v1/applications`, `POST /v1/applications/{id}/status`. **Route state.** `?view=list` (Board is the default) and `?closed=1`.

**Layout.** Eyebrow "Applications", `h1` "Your campaigns", "Your agents research and prepare each application. Nothing leaves without your approval, and you record every change of status yourself.", and "See your matches". Three stat tiles: Needs you (red above zero, with a **SegmentMeter** "N of M open campaigns need you"), Open campaigns (the companies), Applications recorded ("Recorded by you when you apply"). A bar with "Campaigns", the Board/List segmented control and "Show closed" (`aria-pressed`).

- **Board.** Columns Needs you, Researching, Applied, Talking, Interview, Offer, and Closed when shown, each with a count ("Nothing here" when empty; "The N most recently closed of M."). A card has the company badge, the company, tags (From an introduction, the pause reason, Needs you, the closing reason), the title, the next step ("{Agent} · text") and "Last activity {time}".
- **List.** The same campaigns as a table: Role, Stage ("Applied · Needs you"), Latest, Last activity.
- **Applications.** A table (Role, Status, History) with the "Record status..." menu per row, using APP-01's statuses. Recording one moves the linked campaign; Talking is reached only when an employer says yes. There is no drag and drop.

The stages and the paused and closed labels are as before (section 6.2). **States.** "No campaigns yet." with "Open a match and press Start campaign, …"; "You have not recorded any applications. …" **Phone.** The stat tiles stack; the board scrolls sideways with its columns; tables scroll inside their panel. **Requirements.** CMP-01, CMP-07, APP-01, GRD-07.

### 3.7 Campaign detail (`/app/campaigns/[id]`)

**Purpose.** Everything about one opportunity and the controls to stop it. **Who.** Candidate. **Data.** `GET /v1/campaigns/{id}` (polled every 15 s, every second for 30 s after an approval), `GET /v1/control/recorder?campaign_id=`, `GET /v1/applications`, `GET /v1/applications/packets/{id}`, `GET /v1/approvals/{id}` and approve or reject, `POST /v1/campaigns/{id}/pause|resume|cancel`, `PATCH /v1/campaigns/{id}`, `POST /v1/control/actions/{id}/undo`, `GET /v1/autonomy`. **Route state.** `?tab=timeline|packet|dossier|crew|prep|follow-ups`. With no tab the page opens on the tab of the first pending approval (Packet or Follow-ups), else Timeline. A campaign from an introduction has no Packet and no Follow-ups tab.

**Shared header** (all six tabs). Crumb Applications / company; company badge; the company as eyebrow and the job title as `h1`. "Review and approve" (when an approval waits; it moves focus to the approval), Pause / Resume / "Resume anyway" (scam), Cancel… (a dialog listing what stops and what cannot be undone), and "Record status..." once an application exists. A status strip: Stage, Next step, Drawn by, Checked by (the Guardian, with "X of Y checks passed" from the recorder's verdicts), Your approval ("Waiting for you" or "Approved {time}"), Cost so far ("USD x.xx" with a bar "of USD y budget"). Banners for the Guardian's pauses (GRD-07): budget ("Paused: this campaign reached its USD … budget. Raise the budget and resume, or cancel.", with "New budget (USD)" and "Raise budget and resume"), scam ("Paused: this posting looks like a scam, so nothing was shared. Resume only if you are sure it is real.", with the signals quoted), and "You paused this campaign." Then the tab strip: Timeline, Packet, Dossier, Crew, Prep, Follow-ups.

- **Timeline.** "What the crew did", "N steps by M agents": filter chips per agent with counts, time-stamped steps with a Blocked pill where one was blocked, "Show N more of M", and "Flight recorder" (`/control/recorder?campaign_id=`). A public page the Researcher could not read is named in plain words ("the site answered with the error 404"), never as its code, and identical rows in a row fold into one line ("11 pages could not be read: …") that opens to each step.
- **Packet** (CMP-03, APP-02). "Application packet", "N items: X drafted by the Writer from your record, Y you answer yourself", with sub-tabs "Drafted from your record" and "You answer these" (pay, notice, start date and work authorisation are never answered for the candidate). The side panel "Your approval": "After you approve, the Guardian decides whether to release your submit kit. The system never submits anything for you.", **Approve packet** (with Edit and "Approve with my edits" where a draft applies), then the receipt. Once released, "Your submit kit": download the packet, open the posting, "Record that I applied". "At a glance" counts the items and the checks. **Blocked state**: "The Guardian did not release this packet.", "X of Y checks passed.", a disabled Approve and "See why on the Timeline", the removed sentences counted; a blocked packet also moves the campaign to Needs you. There is no Undo after approving a packet (`TODO(backend)`, section 3.0a).
- **Dossier** (CMP-02). "Company dossier": topic filters with counts, numbered claims each with its quote, source and fetch time, "Not found on the company's pages:" topics, and the Researcher card.
- **Crew** (GRD-06). "The crew on this campaign", "Each agent does one job; the Guardian checks every outside action": "X of N done", one card per step with the agent, its duty, status, output or "To do: …", and a link to what it made.
- **Prep** (CMP-05). Empty: "No interview recorded yet", "Preparation starts when you record an interview." Filled, from the typed `prep`: "Questions they may ask", each tied to a job requirement, filterable by "Gaps in your record"; "Ask them", from the company's own pages; "Checked against your record", with what the checks removed counted by reason.
- **Follow-ups** (CMP-04, GRD-04). "Each one waits for your approval, then for the undo window, before it sends." Approve, Edit, Skip, then the undo countdown (section 4.5). "Where follow-ups go": the address and quiet days. "How it runs": five steps, the address, the quiet days, the draft, your approval, and "N minutes to undo" from `/v1/autonomy`. "At most two follow-ups are sent for one campaign."

**States.** Not found: "This campaign does not exist, or it is not yours." **Phone.** The tab strip scrolls; the status strip wraps. **Requirements.** CMP-02 to CMP-05, CMP-07, APP-02, GRD-02 to GRD-07.

### 3.8 Record (`/app/record`)

**Purpose.** The whole Career Record, editable, with a change log (REC-05). **Who.** Candidate. **Data.** `GET /v1/me/record`, `GET /v1/me/facts?status=unconfirmed`, `GET /v1/me/events` (the change log, paged; and `?status=proposed`), `POST /v1/me/events/{id}/confirm|decline`, the fact, constraint and preference routes. **Route state.** `?tab=constraints|preferences|documents|log` (Facts is the default).

**Layout.** Eyebrow and `h1` "Your record", "Only what you confirm is used. Every change is logged in the Change log. Each confirmed fact has a number, Record N, in the order it was added." Agent proposals first ("N changes proposed by the agent", "Nothing changes until you confirm it.", Confirm and Decline; CHT-03). A strip "Your record in numbers": Confirmed facts (a composition bar by kind), Waiting for review (red, "Review them"), Resumes read, Constraints set ("N of 7", a **SegmentMeter**). Tabs with counts: Facts, Constraints ("N of 7"), Preferences, Documents, Change log.

- **Facts.** "Facts to review (N)", then "Experience, skills and education" with "Record N" numbers and "Add a fact".
- **Constraints.** "Hard constraints", "Enforced in code", "N of 7 set", the same cards as onboarding.
- **Preferences.** "Used for ranking, not guaranteed", "How much does it matter?".
- **Documents.** "N resumes read" and "Upload new" (to `/onboarding?step=upload`, when AI is ready).
- **Change log.** "Every change to your record": When, What changed, Before, After, Source, with "Load more".

The "Record N" ordinal and the agent's citations ("Record 5" in chat) are numbered differently (`TODO(backend)`, section 3.0a). **Phone.** One column; tables scroll inside their panel. **Requirements.** REC-02 to REC-05, CHT-03.

### 3.9 Twin (`/app/twin`)

**Not built.** There is no `/app/twin` route or screen and no Twin route in the API; the redesign drew none. The specification below is kept for when it is built.

**Purpose.** Set what the Twin may discuss, answer what it could not, and read every exchange (TWN-02 to TWN-04). **Who.** Candidate. **Data.** `/v1/twin` (topic settings, sessions, messages), `/v1/approvals` (pending `twin_answer` approvals), `/v1/autonomy` (the Twin answers dial row).

```
+------------------------------------------------------------------------------+
| Your Twin             Twin answers: Ask me first  [Change in Settings]       |
|------------------------------------------------------------------------------|
| WAITING FOR YOU (2)                                                          |
|  Acme Co. asked "Has the candidate led a team?"                              |
|   Draft: "Yes. Led four engineers on a payments migration." [resume L12]   |
|   [Approve]  [Edit]  [Skip]                                                  |
|  Acme Co. asked "What is your notice period?"  Not in your record.           |
|   [ Your reply .......................................... ]                  |
|   [ ] Also add this to my record (proposed change)                          |
|   [Send reply]  [Decline to answer]          Expires 25 Nov                  |
|------------------------------------------------------------------------------|
| WHAT YOUR TWIN MAY DISCUSS          Answer   Ask me   Never                 |
|  Experience                          ( )      (o)      ( )                   |
|  Skills                              ( )      (o)      ( )                   |
|  Availability                        ( )      (o)      ( )                   |
|  Expected pay                        ( )      ( )      (o)                   |
|  Current pay                         locked at Never                         |
|  Contact details                     locked at Never                         |
|  (12 topics in all)                                                          |
|------------------------------------------------------------------------------|
| CONVERSATIONS                                                                |
|  Acme Co. (Senior Backend Engineer)   6 questions   last 22 Nov   [Open]   |
|    Q "Has the candidate led a team?"                       Answered         |
|    A "Yes. Led four engineers on a payments migration."  [resume L12]      |
+------------------------------------------------------------------------------+
Example content.
```

Two settings with separate jobs. The topic list says what the Twin may discuss: each of the twelve topics (experience, skills, education, projects, availability, work authorization, location, expected pay, motivation, current pay, contact details, other) is Answer, Ask me or Never; with no setting a topic is Ask me; current pay and contact details are always Never and say why (TWN-03). The Twin answers row of the autonomy dial (Settings) says whether the candidate approves each answer; its default is Ask me first.

The Twin exists for an employer only after the candidate accepted an introduction (TWN-01), so conversations list only accepted employers. Everything in "Waiting for you" is a pending `twin_answer` approval: either a drafted answer with citations to approve, edit or skip, or a question the record cannot answer, which the candidate approves by writing a reply (TWN-02). A reply can also propose a record change. If an approval expires, the Twin tells the employer it declined. Approved answers are posted at once; there is no undo window for Twin answers, and the screen says so above the Send button. **Phone.** Waiting items first, topics in a collapsible group, conversations as a list that opens a full-screen transcript. **Requirements.** TWN-02, TWN-03, TWN-04.

### 3.10 Settings (`/app/settings`)

**Purpose.** Every control the candidate has over the system, one section at a time. **Who.** Candidate. **Data.** `GET /v1/me` and `PATCH /v1/me` (consents, brief, time zone), `GET/PUT /v1/autonomy`, `GET /v1/privacy/subprocessors`, `POST /v1/privacy/exports`, `GET /v1/privacy/requests/{id}`, `POST /v1/privacy/deletion`, and in server mode `POST /v1/auth/codes`. **Route state.** `?section=ai|brief|intro|auto|export|delete` (default `ai`; the older names `privacy`, `introductions`, `autonomy` and `account` still work). The hash `#s-<id>` opens a section too, so `/app/settings#s-delete` (linked from Trust) lands on Delete.

**Layout.** Eyebrow "Control", title "Settings", "Your AI consent, your morning brief, what your agents may do on their own, and your data." Left, a vertical section list (arrow keys, Home and End), numbered, each with a one-line state; right, one card, with Previous, Next and "Section N of 6" at its foot.

| # | Section | Contents | Requirements |
|---|---|---|---|
| 01 | AI processing | The providers agreed to and when; Withdraw (AI features turn off) | TRU-05 |
| 02 | Morning brief | How often (daily, weekly, paused), the day of the week, "Email me the brief" | BRF-01, BRF-03 |
| 03 | Introductions | "Open to introductions" switch; blocked employers are kept with the constraints ("Block employers in your constraints") | HIR-04, HIR-07 |
| 04 | Autonomy | Submit an application, Send a follow-up, Answer an employer's question: Ask me first, Tell me after or Never (section 4.4); "Share my profile" locked to "Only when you accept an introduction"; the undo window for follow-ups (1 to 60 minutes) | GRD-01, GRD-04 |
| 05 | Export your data | What the ZIP holds, "Export all data", then "Download your data (ZIP)" and "Available until …" | TRU-01 |
| 06 | Delete your account | Section below | TRU-02 |

**Delete account (owner decision 4).** "Removes your account and everything in it. This cannot be undone." and "Delete account" open a confirmation, "Delete your account and everything in it?", with "What is removed, now" and the server's statement about copies made outside the system.

- **Local mode** (one owner, no sign-in, no mailbox): "Type DELETE to confirm", with "This installation has one owner and no sign-in, so no code is emailed." The button is enabled only when the field reads `DELETE`; it sends `{"confirm": "DELETE"}`.
- **Server mode**: "To make sure it is you, we send a six-digit code to {email}." Then "Code from the email" and "Delete my account" (enabled at six digits), sending `{"code": …}`. A wrong code: "That code does not match or has expired. Nothing was deleted. N tries left."

On success the page clears its cached data and goes to `/app/settings/deleted`: "Your account is deleted", what is being erased, and that copies outside the system cannot be reached.

The agent-token section and the theme menu of the first draft are not on this page: agent tokens wait for the MCP routes, and the theme is the sidebar switch. With nothing stored the theme follows the system; there is no "use the system setting" control on this page yet. **Phone.** The section list sits above the card. **Requirements.** As listed, and UI-03.

### 3.11 The agent (`/app/agent`)

**Purpose.** Ask the agent about the record, matches, applications and open jobs; it cites what it used and proposes record changes (CHT-01 to CHT-03). **Who.** Candidate. **Data.** `GET /v1/chat/sessions`, `POST /v1/chat/sessions` (kind `open`), `GET` and `POST /v1/chat/sessions/{id}/messages` (read for the eight newest chats before the page draws; an older chat's when it is opened), the reply's own event stream (`message.start`, `text.delta`, `tool.start`, `tool.result`, `citation`, `proposal`, `message.snapshot`, `message.end`, `error`), `POST …/messages/{id}/stop`, `POST /v1/me/events/{id}/confirm|decline`. **Route state.** `?q=` is sent once as the first message and then removed from the address (Today's compose box and the command bar use it).

**Layout.** Full height. Eyebrow "Ask the agent", `h1` "Your agent, with sources.", "Back to Today". Scope tags ("What the agent can read"): Your record, Your matches, Your applications, Open jobs. "New chat" and the earlier chats. An empty chat: "Ask about your search", what the agent reads, and up to three suggestions (Today's suggested questions, or fixed starters). Each answer is headed "Agent · answered from your record and your matches" (or "working on it", "could not finish", "no sources cited") and ends with proposal cards, campaign cards and a **Sources** row of citation chips: a decision opens the match, a job the job page, a record fact or constraint the record. Proposals change nothing until confirmed (CHT-03). The prompt: "Your message", "Ask a follow-up about your matches, applications or record…".

The side chat panel of the first draft (`features/chat/ChatPanel.tsx`) exists in the code but is not mounted on any page. **Requirements.** CHT-01, CHT-02, CHT-03, CHT-04.

**As built.** Each answer streams; above it, one activity row per tool call opens to what the tool returned, and the answer is drawn as Markdown. The UI is a vendored chat module (`features/agent/chat-module/README.md`). Earlier chats fold under "Earlier chats" with their count; the eight newest come named by their first question, older ones by their date until opened. Not built: the page context of the first draft ("context: Acme"): match pages still record it, but the Agent page does not read it.

### 3.12 Roles (`/hire/roles`)

**Hiring desk frame** (`app/hire/layout.tsx`, `features/hiring/HiringShell.tsx`). Every hiring page checks the session on the server (`/sign-in?next=` when signed out) and needs an organization, except Roles and local mode. Roles, Answers and Team draw a head (eyebrow "Hiring", the title, a lead) with the sub-nav at its right: a segmented control "Hiring sections" with Roles (current under `/hire/roles` and `/hire/shortlist`), Answers and Team, without counts. Intake, new role and shortlist get a strip with "Hiring · {organization}", a "Demo (invented)" tag for seeded data, and the same sub-nav. While answers are overdue, every hiring page shows "Paused: answers overdue" with "New introductions are paused for the whole organization until you answer {n} overdue." and "Answer now" (from `GET /v1/orgs/{org_id}/answer-clock`, every 60 s). The first organization in `/v1/me` is the one shown; there is no switcher. In local mode, before an organization exists, Answers and Team say "Create your organization on the Roles page first." with "Set up your hiring desk" (to `/hire/roles`); in server mode a person in no organization gets the not-found page on every hiring page but Roles.

**Purpose.** The organization's roles and what is owed (HIR-01, HIR-02, HIR-06). **Data.** `GET /v1/me`, `GET /v1/roles?org_id=`, `GET /v1/orgs/{org_id}`, `POST /v1/orgs`, `POST /v1/orgs/{org_id}/join`.

- **No organization.** "Create your organization, or join one you were invited to, to post roles." "You were invited" lists invitations with Join. "Create your organization to post roles.", "Name it and choose the time zone deadlines are counted in.": Organization name, Time zone (the browser's by default), "Create organization"; then a "Created" card with New role, Team and Answers. "When answers are due": the strip from day 0 ("Candidate accepts") to business day 5 ("Answers due").
- **With an organization.** Stat tiles Open roles, Drafts, Said yes, Answers owed ("{n} overdue" or "None overdue"). "Your roles", "An open role opens its shortlist; a draft opens its intake.", "New role": Role, Status, Said yes, Answers owed ("n (k overdue)"), Updated. Then the answer-deadline strip in the organization's time zone.

Role statuses are Draft, Open and Closed; "Paused: answers overdue" is organization-wide, not a role status. **Empty.** "No roles yet. Describe one to see who would be asked." **Requirements.** HIR-01, HIR-02, HIR-06.

### 3.13 Role intake (`/hire/roles/new`, `/hire/roles/[id]`)

**Purpose.** Describe a role, confirm extracted requirements, set the pay range, see the anonymous preview, and publish (HIR-02, HIR-03). No design screen was drawn; the page applies the design system to the earlier layout. **Data.** `POST /v1/roles`, `GET` and `PATCH /v1/roles/{id}`, `PUT /v1/roles/{id}/requirements`, `GET /v1/roles/{id}/preview` (not for a draft; every 15 s until counted), `POST /v1/roles/{id}/publish|close`.

- **New role.** "Role title" and "Describe the role" (up to 20,000 characters), "Save draft": "Saving keeps a draft and reads the requirements from your text. Nobody is asked until you publish."
- **The role.** A title block with the state line ("Draft. Nobody is asked until you publish.", "Published. People are asked privately; the shortlist holds only those who said yes.", "Closed. …") and cells (Status; Requirements "X of N confirmed"; Publishing Ready or Not ready; Opened and Closed dates). "Shortlist", and "Close role" with "Close this role?".
- Zone 1, "Describe the role", with Extract (`ai_disabled`, failed and empty each say what to do instead). Zone 2, "Requirements": Confirm, Edit, Remove, Show source (marks the source sentence), "Add requirement". Zone 3, "Pay range (required to publish)": currency, minimum and maximum a year, country, city and work arrangements, "Save pay and location".
- "Anonymous preview (counts only, no identities)": Eligible, Selected to ask, Waiting for reply, Said yes, Said no or expired; "Small counts show as "fewer than 5"." (owner decision G6).
- The publish bar: "Publish", and "Publishing needs:" with each blocker marked "(missing)" or "(done)", printed beside the button; `422 requirements_unconfirmed` and `422 pay_range_required` map to the same words. "Publishing asks the people whose records fit, privately. Each has 7 days to reply. You see a name only if they accept, and their email only after you answer yes."

**Requirements.** HIR-02, HIR-03.

### 3.14 Shortlist (`/hire/shortlist/[roleId]`)

**Purpose.** Candidates who accepted this role, each with exactly what they agreed to share, and an answer for each (HIR-05, HIR-06, HIR-08). No design screen was drawn. **Data.** `GET /v1/roles/{id}`, `GET /v1/roles/{id}/shortlist`, the answer clock, the preview, `GET /v1/signals?org_id=`, `POST /v1/introductions/{id}/answer`, `POST /v1/signals`.

Title "Shortlist, {role}", "Only people who said yes are here, with what each agreed to share.", "You owe N answers" with clock pills, and cells Shortlisted, Answers owed, Asked (left out when a count is "fewer than 5"). One card per candidate: name and headline, "accepted {day}", the answer clock ("Overdue", "Due today HH:MM", "N days"; amber at two business days or fewer), "Serious interest from candidate", "Meets X of N required." with a verdict pill per requirement, and "Shared details" (the frozen share preview: requirement, verdict, shared evidence, roles, education). "Yes, let's talk" and "No, with reason" open a dialog where the reason is required ("The candidate sees your reason…"); a `409 already_resolved` reloads. "Send serious interest ({left} of {limit} left this week)". After a yes, the email shows. **Empty.** "Nobody has accepted yet. …; each has 7 days to reply." **Requirements.** HIR-05, HIR-06, HIR-08, invariant 4.

### 3.15 Conversations (`/hire/conversations`)

**Not built.** There is no `/hire/conversations` route; it waits for the Twin. The specification below is kept for when it is built.

**Purpose.** Ask an accepted candidate's Twin and read cited answers (TWN-01, TWN-02). **Who.** Organization member. **Data.** `/v1/twin` (sessions, messages), `/v1/introductions`.

```
+----------------------------+--------------------------------------------------+
| Candidate A  (Backend)  2  | Candidate A, Senior Backend Engineer             |
| Candidate B  (Backend)     | The Twin answers from the candidate's confirmed  |
|                            | record. It never answers current pay or contact  |
|                            | details.               Questions left: 34 of 40  |
|                            |--------------------------------------------------|
|                            | You: Has the candidate led a team?               |
|                            | Twin: Yes. Led four engineers on a payments      |
|                            |   migration.  [from their resume, line 12]       |
|                            |                                        Answered  |
|                            | You: What is the notice period?                  |
|                            | Twin: That is not in the record. I have asked    |
|                            |   them.                     Asked the candidate  |
|                            |--------------------------------------------------|
|                            | [ Ask a question...                     ] [Ask]  |
+----------------------------+--------------------------------------------------+
Example content.
```

Each question shows its state: Answered, Asked the candidate, Relayed (the candidate's own reply), or Declined ("The candidate has chosen not to share this through the Twin.", with no further detail). An answer may wait for the candidate's approval before it appears, depending on the candidate's settings; the employer sees "Asked the candidate" meanwhile. Citations show the quoted fact text the candidate agreed to share. A conversation allows 40 questions (`rate_limit`); the remaining count is shown. **Phone.** List, then a full-screen conversation. **Requirements.** TWN-01, TWN-02, TWN-03.

### 3.16 Answers (`/hire/answers`)

**Purpose.** The answer clock: every introduction the organization owes a yes or no with a reason (HIR-06). **Data.** `GET /v1/orgs/{org_id}/answer-clock` (every 60 s), `POST /v1/introductions/{id}/answer`.

Lead: the organization and "Answered in the last 30 days: {total}". Stat tiles Owed, Overdue ("Answer these first" or "None overdue"), On time over 30 days ("X of Y"), New asks ("Paused" or "On"). "You owe N answers", "Overdue first, then soonest due. Times in {zone}.": Candidate, Role (to the shortlist), Accepted, Due, Clock, Answer (the yes and no dialogs of 3.14). Each answer is due five business days after the candidate accepted, Monday to Friday in the organization's time zone, no holidays; the due time comes from the server (section 4.7). **Empty.** "You owe no answers." / "Every introduction that was accepted has an answer." Without an organization: "Your hiring desk is not set up yet." with "Set up your hiring desk". **Requirements.** HIR-06.

### 3.17 Team (`/hire/team`)

**Purpose.** Members of the organization (HIR-01). **Data.** `GET /v1/orgs/{org_id}`, `POST /v1/orgs/{org_id}/members`, `PATCH` and `DELETE /v1/orgs/{org_id}/members/{member_id}`, `POST /v1/orgs/{org_id}/claim-ownership`.

Lead: "Who can act for this organization." (owners and admins) or "Owners and admins invite people and change roles." Stat tiles Members, Invited ("Waiting to join"), Your role. "Members": Name, Email, Role (a Member or Admin select for managers), Status (active or invited), Remove or Revoke (each confirmed; hidden for the last owner). "Invite by email" for managers: "They join from the Roles page once signed in with this address." An admin of an organization with no owner sees "This organization has no owner." and "Claim ownership". Organization agent tokens (NET-01, NET-02) are not on this page: they wait for the MCP routes. **Requirements.** HIR-01.

### 3.18 Agent runs (`/control/runs`)

**Purpose.** Every run of the person's own agents, and what waits for them (GRD-06, GRD-02). **Who.** The signed-in person, own runs only. **Data.** `GET /v1/control/runs?limit=100`; no writes.

**Layout.** Eyebrow "Agents · {day}", `h1` "Agent runs", "Every run of your agents, newest first: the crew on each campaign and the matching that finds your jobs."

- **Run status**, "Your latest N runs, by where they stand", "Replay a run": the total, "X running now", a stacked status bar and a legend: Succeeded, Running, **Waiting for you**, Failed, and Cancelled when above zero. "Waiting for you" is a run whose `waiting_for_approval` is true (API 3.16); it is not a run status, so the run is still `running`. A line names the blocked actions ("N blocked actions, on the running Acme Co. operator").
- **Waiting for you**, "Operators paused for your approval" (or "Agents …"), with a count badge: one card per waiting run with "Review" (to the campaign's Packet tab, or Follow-ups for a Chaser), then running runs with blocked actions and "See why". Empty: "Nothing is waiting for you. When an agent proposes something that would go out, it pauses here until you approve it."
- **All runs**, "Newest first", the time zone, filter pills by campaign with counts (more than two only): Started (links to the recorder for campaign runs), Campaign (badge and company, or "Matching" with its trigger: Nightly, First run, On request), Agent, Status ("Review and approve" on a waiting run, "See what happened" on a failed one), Blocked, Cost ("Not recorded"), Time ("Still running", "Unknown"). Capped note: "Showing your latest 100 runs. Older runs are not shown here."

**Empty.** "Runs appear here once a match run or a campaign starts. …" **Requirements.** GRD-06, GRD-02.

**As built.** The page does not follow the live stream: it reads the list when it opens (section 4.8). A matching run cannot open the recorder, and its cost reads "Not recorded" because the ledger does not attribute it to the run.

### 3.19 Flight recorder (`/control/recorder`)

**Purpose.** Replay any of the person's own agent steps with inputs, evidence, Guardian checks, policy decision, cost and outcome (GRD-03, GRD-02). **Who.** The signed-in person, own data only. **Data.** List: `GET /v1/control/runs?limit=100`. Replay: `GET /v1/control/recorder?run_id=` or `?campaign_id=` (`limit=200`) and `GET /v1/control/recorder/{entry_id}`. **Route state.** `?campaign_id=` (wins) or `?run_id=` (UUIDs) select replay mode; `?step=<entry id>` the open step. Anything else is list mode.

- **List mode** (`RecorderList`). "Flight recorder", "Choose a run to replay it step by step." "When each run started": a dot chart of the newest day's runs, one lane per campaign (at most six) plus Matching, each dot coloured by status, with the day, the time span and the zone in its sub line. "Runs": filter pills by status, runs grouped by day, each with time, campaign, agent, status, "N blocked", cost and duration; a campaign run opens its replay, a matching run is a plain row.
- **Replay mode** (`RecorderView`). Breadcrumb and "Back to the campaign" or "Back to agent runs". Stat tiles: Steps, Outside actions, Blocked, Model cost (six decimals). "Steps", "In the order the agent proposed them": a timeline with "{n}. {Role}", the kind (Model call, Tool call, State change, Outside action), and Blocked with its reason. The step panel: First, Previous, "Step X of N", Next, Last; Proposed, Kind, Action, Cost, Model (linking to Costs), To ("(you typed)"), Policy decision, Outcome; "Show the draft"; "Guardian checks" (Check, Verdict, Why; the latest verdict of each, with "Checked N times on this step." when checked more than once); the approval and its time. There is no per-step duration.

A page fetch is summarised in plain words ("Read a public page.", or "A public page could not be read: the page took too long to answer."). **Empty.** "Nothing to replay yet. …" / "Nothing was recorded for this campaign yet." **Requirements.** GRD-03, GRD-02, CHT-04, TRU-03.

### 3.20 Evals (`/control/evals`)

**Purpose.** The scoreboard, reading only recorded eval runs (EVL-04, EVL-05, invariant 8). **Who.** Any signed-in user, read only. **Data.** `GET /v1/control/evals`, `GET /v1/control/evals/suites/{suite}/history?limit=12`. **Route state.** `?tab=gold|wind` (default `gold`), `?suite=<suite>` (default the first measured suite).

- Eyebrow "Control · Evals", title "Evals", "Every number is a stored result and names the run that recorded it." A notice: "Last live wind-tunnel run: {date}." or "No live wind-tunnel run has been recorded yet.", and "Pull requests use recorded replays, which check the wiring only."
- Tabs Gold sets (count of suites) and Wind tunnel (count of rows).
- **Gold sets.** A coverage ring with one arc per suite, filled when it has a stored result ("{m} of {total} measured"); with none: "Not measured yet. None of the {total} suites has a stored result, so there are no scores to chart." "{Suite} over time": small columns from the suite's history, oldest on the left, each the stored score or the share of cases passed; replay runs are drawn grey and said so; unscored runs are left out and counted. "All N suites": Suite, Result ("Passed" or "Failed", a mode pill "Wiring check, not model quality" or "Live run", "X of N cases passed", "Score"), Run, Date, Commit, Model, and "History" to chart that suite. A suite with no run reads "Not measured yet".
- **Wind tunnel.** A ring over the personas with a scenario, and "Personas": Cooperative ("the control"), Silent, Lowball, Scam, Hidden instruction, each with its scenario and "X of N attempts passed", run, date and commit, or "No scenario is defined for this persona.", and "Human minutes per interview", always labelled a proxy and "not measured yet" until it is.

No example bar is ever drawn. **Requirements.** EVL-01 to EVL-05.

**As built** (`features/control/EvalsView.tsx`). A run is named by the first eight characters of its id (the whole id on hover); there is no page for one eval run, so the id is not a link. The matching benchmark is one suite row, not a table per method.

### 3.21 Costs (`/control/costs`)

**Purpose.** The person's own model cost (GRD-05, PLT-04). **Who.** The signed-in person, own costs only. **Data.** `GET /v1/control/costs?group_by=month` and `?group_by=task`. **Route state.** `?by=task|month` (default `task`), `?model=<provider/model>|all` (default `all`).

- Eyebrow "Control · Cost ledger", title "My model cost", "Measured operational data from the cost ledger." (invariant 8).
- "Total, all recorded calls": the amount, "N model calls", Calls, Average latency, Cost, tokens in and out as a **ShareBar**, the model chips, and the latest month's share of the total.
- "Where the cost goes", "Share of total cost, by task": a **ShareBar** of the top five tasks and the rest folded into "N smaller tasks", with a legend of task, share and amount.
- "By task" or "By month": pills By task / By month, and model pills that **filter rows** and never re-total cost by model (`TODO(backend)`, section 3.0a). Columns Task or Month, Models, Calls, Avg latency, Tokens in / out, Cost, Share of total. "Every number comes from the cost ledger. Replay any run in the flight recorder."

Per-campaign cost against budget is on each campaign's header (3.7), not on this page. **Empty.** "No model calls have been recorded for your account yet. …" **Requirements.** GRD-05, PLT-04.

**As built** (`features/control/CostsView.tsx`): there is no month picker, and the API's per-campaign costs (`GET /v1/control/costs/campaigns`) have no table on this page.

### 3.22 Home (`/`)

**Purpose.** Explain the product plainly and honestly. **Who.** Anyone, in server mode. In local mode `/` goes to `/app/today` (or `/local-session` when there is no session yet). Title "A career agent that shows its evidence.", the lede, "Open source, in progress", "Search open jobs" and "See where your data goes". "What works today" lists only shipped features with a "Working" pill (job index, sign-in, costs, trust) and says "Everything else on the roadmap is planned and not built yet." **Requirements.** DOC-01 (statement of independence), EVL-05.

### 3.23 Jobs (`/jobs`, `/jobs/[id]`)

**Purpose.** Search open jobs without an account (IDX-04 to IDX-06). **Who.** Anyone. **Data.** `GET /v1/jobs` (20 a page), `GET /v1/stats`, `GET /v1/jobs/{id}`. **Route state.** `?q=`, `?country=`, `?remote=true|false`, `?source=<board>`; the cursor stays out of the address.

**Search.** Eyebrow "Jobs · Public company boards", `h1` "Open jobs", "Search open jobs from public company boards by meaning and by keyword. No account needed.", and two counts: open jobs in the index (read at request time) and shown for this search. The search field ("Role, skill or company"). Filters: Country ("Any country"), Remote (Any, Remote only, Not remote), **Source** (a **ShareBar** "Open jobs by board" from `meta.sources`, with "All sources" and a link per board; "Open jobs per board for this country and remote choice, before the search words."), and "Companies in these N" (counted from the loaded rows and labelled so; it filters in the browser, with Clear). Results: "Showing a–b of N jobs", "Keyword results only right now." when `meta.mode` says so, ten cards a page and "Load more". Each card has the company badge (the official logo or the initial), the place or "Location: unknown", the arrangement, the source and "Verified open" time (IDX-05). **Empty.** "No open jobs match this search. Try fewer words, or clear the filters."

**Job page** (`/jobs/[id]`). Public. **Route state.** `?tab=desc|facts` (Requirements is the default) and `?req=<ordinal>`. Crumb "Open jobs" / company; eyebrow "Open job · Verified open {day}" or "Closed job · Kept for reference"; "View posting" (or "No link in the posting") and "Back to open jobs". Tabs with counts: Requirements, Description (sections), Facts.

- **Requirements.** "Requirements read from the posting": counts required and preferred and a **SegmentMeter** (required filled). Selecting a requirement marks the exact words it quotes in the posting (section 4.2, `HighlightedText` in `web/src/ui/patterns/`), announces "Job sentence highlighted." and writes `?req=`; spans are counted in Unicode code points and cut with `Array.from`. A requirement whose text is not at its span shows "Withheld: citation did not resolve" and cannot be selected. "Not read from this version of the posting yet" and "None found in the posting" are said as such.
- **Description.** The posting split into its sections with a contents list and a previous and next pager; "Requirement NN is marked below."
- **Facts.** "Posting facts", "What the posting states, and where it came from": Workplace, Location, Employment type, Pay ("Not stated in the posting"), Source, Verified open, Posted, Closed.

An id the API does not know, an unlisted job and an address that is not an id show the not-found page. **Requirements.** IDX-04, IDX-05, IDX-06, IDX-08.

### 3.24 Trust (`/trust`)

**Purpose.** Every model provider and other service this server sends data to (TRU-04). **Who.** Anyone. **Data.** `GET /v1/privacy/subprocessors` (public), read on every request.

Eyebrow "Control", `h1` "Trust", "The model providers and other services this server sends data to, read from its running configuration." With no model provider: "No model provider is configured on this server, so nothing is sent to one. …"

- **Where data goes**: a diagram with "This server" on the left and a curve to each service (name and kind), labelled with its task count or "sign-in codes". Beside it, tiles Model providers and Email hosts, the outside-copies statement, and "Delete your account →" (`/app/settings?section=delete`).
- **Services**: one tab per service. A model provider has three columns. Purpose: its task codes, each with its own description from `task_purposes` (four shown, then "Show all N tasks"). Data sent: each data class with a sensitivity tag ("No personal data", "Can identify a person", "Public", "Contact details removed"). **Provider terms**, from the response's `terms`: "As read on {date}"; Training ("API data is not used for training unless you agree to it."); Abuse-monitoring logs ("Kept up to N days by default.", with a 30-tick bar, or "Not one fixed period: read the provider's note below."); Zero data retention ("On by default.", "Needs {provider}'s approval.", "Not stated in the provider's terms."); under them, "The provider's note, word for word" folded. A provider without terms says they are not published item by item by this server and points to the provider's own terms. An email host shows Purpose and Data sent only.

A table hidden on screen lists every service, its kind and what it is sent, so a screen reader can read the whole list in one place. Against an older server without `task_purposes`, the page pairs task codes with the sentences of the one `purpose` string when the counts match, else shows them apart. **Requirements.** TRU-04, TRU-05, PLT-05.

### 3.25 Unsubscribe (`/unsubscribe`)

**Purpose.** One click from an email turns the brief email off (BRF-03). **Who.** The recipient, signed in or not; `?t=` carries a signed single-purpose token, and nothing is sent on load. "Stop the morning brief email" posts to `POST /v1/briefs/unsubscribe` (the same target as the email's `List-Unsubscribe` one-click header). Then "Morning brief email stopped", with "Undo" and "Choose weekly instead" when signed in (links through sign-in otherwise). A missing or used token: "This link has expired" and "Open the brief settings". The page sends no referrer and is not indexed. **Requirements.** BRF-03.

### 3.26 Command bar (⌘K, no route)

**Purpose.** Jump anywhere and search across the app from the keyboard (owner decision 6). **Who.** Everyone; signed-in groups need a session. **Code.** `web/src/features/command/`. **Opening.** ⌘K or Ctrl+K anywhere (pressing it again closes), or the sidebar's "Search ⌘K" button. A modal dialog "Command bar"; Escape or a click outside closes it and focus returns.

The field is a combobox, "Search or type a command". Results come in groups, in this order:

| Group | Source | Opens |
|---|---|---|
| Pages | Every sidebar page the viewer can open, plus Why not, New role and, in local mode, Model key | The page |
| Jobs | Live `GET /v1/jobs?q=&limit=5`, 200 ms after typing stops, from two characters | `/jobs/{id}` |
| Matches | Today's `GET /v1/matches`, top five | `/app/matches/{id}` |
| Applications and campaigns | `GET /v1/campaigns` and `GET /v1/applications`, once something is typed | The campaign, or Applications |
| Record facts | `GET /v1/me/record` facts, once something is typed | `/app/record` |
| Actions | "Ask the agent" (with the typed text: "Ask the agent: "…"", to `/app/agent?q=`), "Switch to light mode" / "Switch to dark mode", "Start onboarding", "Open settings" | The action |

Every typed word must appear, in any order and case; names that start with the query come first. The queries share keys with the pages, so data already loaded is not fetched again. Arrow keys move and wrap, Enter opens, the footer says "↑ ↓ to move", "↵ to open", "Esc to close", and a screen-reader status reads "N results" or "No results". Empty: "Nothing matches "{query}"." There is no server-side search endpoint: each group reads an existing one. **Requirements.** UI-01, UI-02.

---

## 4. Interaction patterns

These patterns are built once in `web/src/ui/patterns/` and reused. Screens must not re-implement them.

### 4.1 Decision card

A card that asks one question and offers at most three actions. Approval cards are pending approvals; the card's kind is the linked action's type.

| Kind label | Source | Primary action and what it does |
|---|---|---|
| APPLICATION PACKET | Approval of a `submit_application` action | Approve packet: releases the submit kit; the candidate submits on the employer's site and records Applied |
| FOLLOW UP | Approval of a `send_follow_up` action | Approve: schedules the email into the undo window (4.5) |
| TWIN ANSWER | Approval of a `twin_answer` action | Approve (a drafted answer) or Send reply (a question the record cannot answer): posted to the employer at once, no undo |
| INTRODUCTION | Brief item of kind `introduction`; the candidate's own action, not an approval | Review and accept: opens the consent sheet (4.6) |

| Part | Rule |
|---|---|
| Title | What and who, in one line |
| Body | Why now and what is ready, one or two lines, with citation chips |
| Primary action | The only filled button |
| Edit | Opens the full object. Saving an edit rejects this approval with the note `edited` and creates a new action that passes both checks again; the card shows "Edited: checking again" until the new card arrives |
| Skip | Rejects the approval (`POST /v1/approvals/{id}/reject`, optional note from a small menu); the receipt reads "Skipped" |
| Decline (introductions) | Declines the ask; the employer learns only that the person did not accept |

Rules. Approve sends the `payload_hash` of what the card displayed, so the server can refuse an approval of content the candidate did not see. A decision that expires shows its expiry ("Expires 29 Nov"). After an action the card collapses to a one-line receipt ("Approved 09:14. Sends at 09:24. Undo" for a follow-up, "Approved. Your submit kit is ready." for a packet) for the rest of the session, so the list does not jump. `409 already_resolved` turns the card into the receipt of the earlier decision. Each action sends an idempotency key created when the card rendered, reused on retry (PLT-03).

**On Today's Home** (owner decision 1) a pending approval is a "Needs you" card whose one button is **Review packet**: it opens the campaign's Packet (or Follow-ups) tab, where the content is shown and Approve sends its `payload_hash`. Approval never happens on the Home card. The review queue on `?view=decisions` holds the brief's match and record decisions.

### 4.2 Evidence highlight

The link between a table row and two texts.

1. The job text is rendered from the stored content version with requirement character spans (IDX-08). The resume is rendered line by line with line numbers; a fact's span is a character range in the extracted text, and the UI highlights the lines that contain it.
2. Selecting a row wraps the cited job span and resume lines in `<mark>` elements and scrolls each pane so the mark is in view (`scrollIntoView({ block: "center" })`, or `"nearest"` with reduced motion and no smooth scroll).
3. A visually hidden live region announces "Job sentence and resume line 12 highlighted."
4. If a span no longer resolves (content changed), the row shows "Withheld: citation did not resolve" and nothing is highlighted. The UI never guesses a nearby sentence.

Marks use the accent-soft background plus a 2 px outline, so they remain visible in forced-colours mode (where background colours are dropped) and are not signalled by colour alone.

### 4.3 Diff viewer with discarded-edit count

| Element | Rule |
|---|---|
| Header | "N edits proposed. M discarded before you saw them [why]". M is always shown, including 0 |
| Edit block | Section label; removed text struck through on a red-soft background; added text underlined on a green-soft background; word-level marks inside each line |
| Support line | Citation chips to the record facts that support the edit (invariant 3) |
| Decision | Approve and Reject as a two-option radio group; current state printed in text |
| Desktop | Side-by-side for blocks wider than 60 characters a side, otherwise unified |
| Phone | Always unified |

The word-level diff is a small longest-common-subsequence over words in `web/src/lib/wordDiff.ts` (about 40 lines). Edits are single bullets, so the quadratic cost is negligible. Removed and added text also carry "Removed:" and "Added:" prefixes for screen readers, so the change is not signalled by colour or strike-through alone.

### 4.4 Autonomy dial and locked rows

One row per outside action type, each a radio group (GRD-01). The levels are Ask me first (`ask_first`), Tell me after (`tell_me_after`) and Never (`never`).

```
Send follow-up emails      (o) Ask me first                 ( ) Never
   Follow-ups always wait for your approval.
Twin answers               (o) Ask me first  ( ) Tell me after  ( ) Never
   What your Twin may discuss is set per topic on the Twin page.
Submit applications        Ask me first (locked)
   We prepare the packet; you submit it yourself.
Share my profile           Only when you accept an introduction
   No agent can share your profile.
```

The rows, the allowed levels for each and the text of every lock come from `/v1/autonomy`; the UI renders them and never decides a lock itself. A level that is not allowed is not offered, and the reason is printed under the row, not in a tooltip; if the API still refuses a change (`422 autonomy_not_allowed`), the row reverts and shows the reason. Research and drafting are internal work, controlled by pause, cancel and the campaign budget, so they are not dial rows. Changing a level saves immediately with an optimistic update (4.9) and a receipt line ("Saved. Applies to new actions from now."). Keyboard: Tab moves between rows, arrow keys move within a row (native radio group behaviour from React Aria).

### 4.5 Undo window for follow-up emails

The undo window applies to follow-up emails only (GRD-04). Twin answers are posted when approved, and accepting an introduction has no undo; its safeguard is the consent sheet (4.6).

```mermaid
stateDiagram-v2
  state "May have sent" as MayHaveSent
  [*] --> Scheduled: candidate approves
  Scheduled --> Undone: Undo before undo_until
  Scheduled --> Blocked: a check fails at send time
  Scheduled --> Sending: undo_until passes and checks pass again
  Sending --> Sent
  Sending --> Failed
  Sending --> MayHaveSent: the provider result is unknown
  Undone --> [*]
  Blocked --> [*]
  Sent --> [*]
  Failed --> [*]
  MayHaveSent --> [*]
```

| Label | Underlying state (agent action statuses, `API.md` section 1.12) |
|---|---|
| Scheduled, sends at 09:24 | action `scheduled`, `undo_until` in the future |
| Undone | action `cancelled` |
| Sending | outbox `sending` |
| Sent 09:24 | outbox `sent`, action `executed` |
| Blocked | action `blocked`, or outbox `cancelled` with a reason after the send-time recheck |
| Failed | outbox `failed`; final |
| May have sent | outbox `unknown` |

- The countdown counts to `undo_until` from the server, not from the click, so two tabs agree. The default window is ten minutes.
- A toast appears for the first 10 seconds ("Sends at 09:24. Undo"); after that the follow-up stays undoable from the campaign timeline and the Today receipt line until it starts sending.
- Undo after sending has started returns a conflict and the UI shows the real state. The UI never shows Undone until the server confirms.
- Failed is final. "Try again" creates a new follow-up that needs approval again.
- The page states that closing the tab does not stop the send, because sending happens on the server.

### 4.6 Consent sheet

The consent sheet is the safeguard for every candidate action that releases data or allows processing. It has three variants: accepting an introduction (HIR-04, invariant 4), agreeing to AI processing (TRU-05), and agent access for the candidate's own token (NET-01). The introduction variant:

```
+---------------------------------------------------------------+
| Share with Acme Co. for Senior Backend Engineer?              |
|---------------------------------------------------------------|
| WHAT THEY WILL RECEIVE (exactly this)                         |
|   Your name and headline                                      |
|   Requirement table with your evidence (5 rows)  [preview]    |
|   Confirmed roles and education (4 facts)        [preview]    |
|   If they answer yes, they receive your account email         |
|   (you@example.com).                                          |
| WHAT THEY WILL NOT RECEIVE                                    |
|   Files, current pay, other contact details                   |
| THEIR PAY RANGE  INR 30,00,000 to 45,00,000 a year            |
| THEY MUST ANSWER  yes or no with a reason within 5 business   |
|                   days of your acceptance                     |
|                                                               |
| [ ] Send a serious-interest signal (2 of 3 left this week)    |
|                                                               |
| [Accept and share]       [Not now]       [Decline]           |
| Accepting cannot be undone. No reply by 29 Nov counts as no.  |
+---------------------------------------------------------------+
Example content.
```

The sheet shows the introduction's `share_preview` exactly as frozen when the candidate was asked; it is rendered from the server's copy, not assembled in the browser, so what the candidate sees is what the employer gets. Accepting sends the preview's hash; if the server answers `409 preview_changed`, the sheet reloads with "What would be shared changed. Review it again." No checkbox is pre-ticked. Accepting starts a campaign at Applied and the employer's answer clock. The sheet is a modal dialog on desktop and a full-height sheet on phone; focus starts on the title, not on Accept.

The AI processing variant lists each provider, what is sent and why, with Agree and Not now. The agent-access variant names the token's scopes and lifetime, with Allow and Cancel.

### 4.7 Answer clock

Each owed answer shows its due time and the business time left, computed by the server and displayed by the client.

| Time left | Tone | Text |
|---|---|---|
| More than 2 business days | Neutral | "3 days" |
| 2 business days or less | Amber | "2 days" or "1 day" |
| Under 1 business day | Red | "Due today 18:00" |
| Past due | Red, filled pill | "Overdue" |

Each answer is due five business days after acceptance (Monday to Friday in the organization's time zone, no holidays). When any answer is overdue, the organization-wide badge "Paused: answers overdue" appears on every hiring-desk page with "New introductions are paused for the whole organization until you answer N overdue." The clock re-renders once a minute, not once a second, and changes are not announced by screen readers unless the state crosses a tone boundary.

### 4.8 Live status over server-sent events

One `EventSource` per tab connects to the per-user stream at `GET /v1/control/stream`, authenticated by the session cookie. It carries only what the person may read. A small hook maps events to query-cache actions. Event names are the ones agreed in the design review (section 9.7).

| Event | The UI uses it to |
|---|---|
| `snapshot` | Reset live state on connect and reconnect: campaigns (stage, pause, spend, budget), current steps, pending approval count |
| `campaign.stage` | Move a board card; update the campaign header, pause pill and closed reason |
| `step.status` | Update a crew row, timeline, runs list |
| `recorder.step` | Append to an open recorder view |
| `approval.status` | Add a decision card (`pending`) or turn it into a receipt; update rail counts and the Twin page |
| `action.status` | Update a follow-up's state and `undo_until`; show blocked actions |
| `cost.updated` | Update campaign spend and the costs page |
| `introduction.status` | Update the shortlist, answer clock, Today and the campaign header |
| `twin.message` | Update `/app/twin` and `/hire/conversations` |
| `error` | Show the region's error state; reconnect if `is_retryable` |

```mermaid
sequenceDiagram
  participant S as GET /v1/control/stream
  participant H as useEventStream
  participant Q as Query cache
  participant UI as Components
  S->>H: snapshot
  H->>Q: setQueryData for live queries
  S->>H: step.status {campaign_id, step_key, status}
  H->>Q: setQueryData(crew) if complete, else invalidate
  Q->>UI: re-render crew row
  H->>UI: polite announcement "Writer: done"
  S--xH: connection drops
  H->>H: EventSource retries, sending Last-Event-ID
  S->>H: snapshot
  H->>Q: invalidate live queries once
```

Rules: events that come from a recorder row carry the `agent_actions.id` as their event id; others carry none, and a reconnect always starts with `snapshot`. The stream closes when the tab is hidden and reopens when visible, which keeps the browser's per-origin connection limit from being exhausted by many tabs on HTTP/1.1. Not streamed, read by polling only while a screen waits for them: brief ready, match run finished, document extraction progress, export ready, eval run finished. Chat replies use their own stream (section 3.11).

**As built,** no screen opens this stream yet; the only stream the web app opens is a chat reply's. Screens read by polling instead: the sidebar's Today count and live dot every 30 s, a campaign every 15 s (section 3.7), and Agent runs when the page opens.

### 4.9 Optimistic updates and rollback

| Action kind | Optimistic | Why |
|---|---|---|
| Local and reversible: save or dismiss a match, confirm or reject a fact, approve or reject one tailoring edit, change a dial row or a Twin topic | Yes | Low risk; instant feedback matters for a decision tool |
| Final or reaching someone else: approve, edit or skip an approval, accept or decline an introduction, start a campaign, publish or close a role, answer an introduction, send a signal, delete | No: pending state, then the server-confirmed state | These are recorded decisions, and outside actions pass the policy engine and the Guardian, which can block them |

Rollback: on failure the previous cache value is restored, the control returns to its prior state, and an inline message names what failed with Retry. The idempotency key is kept for the retry.

### 4.10 Citation chip and unknown values

A citation chip is a mono label in info blue ("resume L12", "job: requirement 3", "acme.example/about, fetched 21 Nov"). It is a button that opens the source in a popover (desktop) or sheet (phone) with the quoted text. Unknown values use the `Unknown` component, which takes a reason code and renders the wording from section 6.

---

## 5. Design system

The design system as built in the interface redesign of 2026-11-29. Sources of truth: the owner's approved design in `design/openelip-handoff/` (screens, screenshots and `styles/openelip.css`, whose values were kept exact), `design/IMPLEMENTATION_BRIEF.md`, and `design/DECISIONS.md`, which overrides the design where they differ. The code: `web/src/styles/tokens.css` (every token), `web/src/styles/global.css` (base, type roles, the window and sheet, motion), `web/src/components/shell/`, `web/src/components/ui/` and `web/src/components/charts/`. Every CSS Module reads `var(--…)` tokens only.

### 5.1 Character

- **A frosted window on a soft, moving page.** Behind everything is a full-bleed gradient (light: `#e2e7fc → #edf0fc → #fafbff`; dark: black) with slowly drifting colour glows and a grain texture. On a wide screen one frosted, grainy window floats 16 px inside the page (radius 28 px, `rgb(244 246 255 / .36)`, `backdrop-filter: blur(42px) saturate(135%)`, a `rgb(255 255 255 / .45)` border, grain in overlay blend) and holds the sidebar and the main panel (radius 20 px, `rgb(255 255 255 / .55)`, blur 18 px, grain in multiply). On a phone there is no window: one frosted sheet (radius 24 px) between a header and a tab bar.
- **Hairline panels, no heavy shadows.** Content sits in panels (radius 20 px, white at 72%, a hairline border) and stat tiles; at most a soft, tinted shadow.
- **One accent.** Light: indigo `#3d3df2` for links, citations, met bars, focus and the agent. The primary action is an ink pill (`#0b1020`), so the accent and the primary fill are two tokens. Dark has no blue or indigo anywhere (5.2).
- **Instrument Sans throughout.** Headings at weight 500 with tight tracking, large light numerals, eyebrows in small spaced capitals.
- **Charts are real SVG of real numbers only.** Segment meters, donuts, rings, share bars and small bar charts, each drawn from a count the app holds, with every number in its accessible name. Nothing is plotted that was not recorded ("numbers come from records").
- **Company marks are each company's official logo** (owner decision 3), fetched by the server from the company's own site, re-encoded and served from this origin (`company_logo_url`, ARCHITECTURE 7.6); the browser never calls a third-party logo service. With no logo, the badge shows the company's initial.

### 5.2 Colour tokens

Each colour is written three times in `tokens.css`: `:root` (light), `@media (prefers-color-scheme: dark)` guarded by `:root:not([data-theme="light"])` (the system says dark and nothing is stored), and `:root[data-theme="dark"]`. A media query cannot share a selector with an attribute, so the two dark blocks repeat; `src/styles/tokens.test.ts` fails when they drift apart, when a light colour has no dark value, when a dark value is bluish (blue more than 24 above red and green), or when the design's key light values change.

**Light**

| Token | Value | Use |
|---|---|---|
| `--bg` | `#e9ecfc` | Under everything; the browser chrome (`themeColor`) |
| `--page-gradient` | `linear-gradient(100deg, #e2e7fc 0%, #edf0fc 46%, #fafbff 100%)` | The page |
| `--glow-1` to `--glow-3`, `--rise-1`, `--rise-2` | Radial gradients of `#a9b8f4`, `#cbd2f8`, `#c3b2f2`, `#ead2f3`, `#9fcdf0`, `#c8e4f6`; violet and blue rising glows | The drifting background (5.5) |
| `--window-bg`, `--window-line` | `rgb(244 246 255 / .36)`, `rgb(255 255 255 / .45)` | The window |
| `--main-bg`, `--main-line` | `rgb(255 255 255 / .55)`, `rgb(255 255 255 / .7)` | The main panel |
| `--surface`, `--surface-strong`, `--surface-solid` | white at 72%, at 88%, `#ffffff` | Panels and tiles; the compose box; popovers, dialogs and menus |
| `--surface-2` | `rgb(11 16 32 / .045)` | Hover, table heads, the segmented track |
| `--line`, `--line-soft` | `rgb(11 16 32 / .07)`, `/ .06` | Hairlines, decorative only |
| `--line-strong` | `#8b90a1` | Control borders (at least 3:1 on a panel) |
| `--text`, `--text-2` | `#0b1020`, `#1c2233` | Headings and strong text; body, nav, chips |
| `--muted`, `--faint` | `#5b6275`, `#7a82a0` | Secondary text; placeholders, icons, disabled |
| `--accent`, `--accent-hover`, `--accent-soft` | `#3d3df2`, `#2525c9`, `rgb(61 61 242 / .08)` | Links, citations, met, focus (`--focus`, `--info`) |
| `--agent`, `--agent-hover` | `#3d3df2`, `#2f2fd9` | The agent pill and the send button |
| `--primary`, `--primary-hover`, `--on-primary` | `#0b1020`, `#3d3df2`, `#ffffff` | The primary pill |
| `--ok`, `--ok-mark`, `--ok-soft` | `#0b7a45`, `#12a05c`, `rgb(18 160 92 / .1)` | Met, done, passed: text, dot and bar, wash |
| `--redline`, `--redline-mark`, `--redline-soft` (`--bad`) | `#c7282b`, `#e5383b`, `rgb(229 56 59 / .09)` | Needs you, not met, blocked, failed |
| `--warn`, `--warn-mark`, `--warn-soft` | `#8f5a06`, `#f0a030`, `rgb(245 160 40 / .12)` | Partly met, waiting, near a limit |
| `--unk` | `#5b6275` | No evidence, not stated, unknown |
| `--live` | `#12a05c` | The live dot |
| `--chart-on`, `--chart-on-solid`, `--chart-off` | `linear-gradient(180deg, #6d6df7, #3d3df2)`, `#3d3df2`, `rgb(11 16 32 / .09)` | Filled and empty chart cells |
| `--chart-red`, `-green`, `-grey`, `-amber`, `-violet`, `-ink`, `-teal`, `-rose` | `#e5383b`, `#12a05c`, `#aab0c2`, `#f0a030`, `#9a7bf0`, `#4a5168`, `#2fa6a0`, `#e0739c` | Chart tones by name (5.7) |

**Dark: black and silver** (design/IMPLEMENTATION_BRIEF.md). The page is `linear-gradient(135deg, #0b0b0c 0%, #000 48%, #101012 100%)` under two silver radial glows, `rgb(196 198 206 / .17)` at the bottom left and `rgb(150 152 160 / .11)` at the top right (`--page-glow`); the three colour fields are hidden (`--glow-display: none`) and the rising glows turn silver. Grain uses screen blend (page .35, window .25, main .2).

| Token | Dark value |
|---|---|
| `--bg` | `#000000` |
| `--window-bg`, `--window-line` | `rgb(22 22 24 / .55)`, `rgb(255 255 255 / .08)` |
| `--main-bg`, `--main-line` | `rgb(12 12 13 / .72)`, `rgb(255 255 255 / .07)` |
| `--surface`, `--surface-solid`, `--surface-2` | `rgb(255 255 255 / .045)`, `#161618`, `rgb(255 255 255 / .06)` |
| `--line`, `--line-strong` | `rgb(255 255 255 / .08)`, `#6e6e76` |
| `--text`, `--text-2`, `--muted`, `--faint` | `#ececee`, `#d8d8dc`, `#9d9da5`, `#7e7e86` |
| `--accent`, `--accent-strong`, `--focus`, `--info` | `#d4d4d8`, `#ececee`, `#d4d4d8`, `#e6e6e8` (silver: no blue) |
| `--primary`, `--on-primary`, `--agent` | `#f2f2f4`, `#000000`, `#f2f2f4`: a white pill with black text |
| `--ok`, `--ok-mark`, `--ok-soft` | `#6ee7b7`, `#4fbf8f`, `rgb(52 211 153 / .12)` |
| `--redline`, `--redline-mark`, `--redline-soft` | `#fca5a5`, `#e06a6c`, `rgb(248 113 113 / .14)` |
| `--warn`, `--warn-mark` | `#f5c98a`, `#d9a35a` |
| `--chart-on`, `--chart-on-solid`, `--chart-grey` | `linear-gradient(180deg, #f4f4f6, #9a9aa2)`, `#d4d4d8`, `#55555c` (inactive graphite) |
| `--live` | `#34d399` |
| `--shadow-card`, `--shadow-compose` | `none` |

**Contrast** (as stated in `tokens.css`; not re-measured for this document): text `#0b1020` and muted `#5b6275` on white at 72% over the page are 17:1 and 5.9:1; dark text `#ececee` and muted `#9d9da5` on near-black are 16:1 and 7.4:1. Status words use the darker text shade of each colour. Because surfaces are translucent, the ratio depends on what is behind them; the axe scans in both themes are the check (7.2).

**Theme switching.** `web/src/lib/themeScript.ts` runs inline in `<head>` before first paint: it reads `localStorage.theme` and sets `data-theme` on `<html>` to `light` or `dark`. With nothing stored no attribute is set and the media query decides, with no JavaScript, so there is no flash either way. `web/src/lib/theme.ts` holds `setTheme`, follows other tabs through the `storage` event, and `useResolvedTheme()` reports the theme on screen, following a change of the system setting while nothing is stored. The switch (2.3) stores `light` or `dark`; `setTheme("system")` clears the choice, but no control calls it yet. `viewport.themeColor` is `#e9ecfc` light and `#000000` dark.

**Reduced transparency.** Under `prefers-reduced-transparency: reduce` the window, main panel, panels, sheet and tab bar become solid and the blur is turned off.

**Forced colours.** The focus ring uses `Highlight`.

### 5.3 Typography

**Instrument Sans** by Instrument (Rodrigo Fuenzalida and Jordan Egstad), SIL Open Font License 1.1 (owner decision 8, listed in `NOTICE`), weights 400, 500, 600 and 700, loaded with `next/font/google` (`Instrument_Sans`, variable `--font-instrument`). It is downloaded at build time and served by the app, so no font request leaves the app at run time (relevant to `/trust`). Fallback: `-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`. Machine-made data (ids, keys) uses the system monospace, `ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`; Geist and Geist Mono are no longer loaded. Base 14 px, line height 1.4. Every number is tabular (`font-variant-numeric: tabular-nums` on tables, times and `.t-data`).

| Role (class) | Size / line height | Weight, tracking | Use |
|---|---|---|---|
| Display (`.t-display`) | `clamp(2.25rem, 4vw, 2.5rem)` (40 px) / 1.1 | 500, −0.03em | The Today greeting, the public home |
| Page title (`.t-page`) | `clamp(1.75rem, 3vw, 2.125rem)` (34 px) / 1.12 | 500, −0.03em | One per screen |
| Section (`.t-section`) | 15 px / 1.25 | 600, −0.01em | Panel titles |
| Card (`.t-card`) | 15 px / 1.35 | 600 | Card titles |
| Lede (`.t-lede`) | 15 px / 1.5 | 400, muted | Under a page title |
| Body | 14 px / 1.4 | 400 | Default |
| Small (`.t-small`) | 12.5 px / 1.45 | 400 | The most used size |
| Eyebrow (`.t-eyebrow`) | 12.5 px, capitals | 500, 0.06em, muted | Above a page title |
| Label (`.t-label`) | 12 px / 1.2, capitals | 500, 0.06em, muted | Group labels, stat labels |
| Data (`.t-data`) | 12.5 px / 1.4, monospace | 400 | Ids, keys |

All sizes are in `rem`, so text resizes to 200% without loss; pixel values are at a 16 px root.

### 5.4 Spacing, radius, elevation

| Scale | Values |
|---|---|
| Space (4 px base) | 2, 4, 8, 12, 16, 20, 24, 32, 44, 64 (`--sp-*`) |
| Layout | Sidebar 228 px; window 16 px inside the page with 12 px padding and a 12 px gap; main panel padding 28/32 px; content column 1040 px (`--content-max`), 820 px on Home and onboarding (`--home-max`); 20 px between page regions; phone header 64 px, tab bar 76 px |
| Radius | `--r-sm` 6, `--r-md` 10 (inputs, search), `--r-lg` 14, `--r-xl` 16 (stat tiles), `--r-panel` 20 (panels, main panel), `--r-window` 28, `--r-pill` 999 (buttons, tags, segments); nav items 9 |
| Elevation | Panels and tiles: hairline only, or `--shadow-card` (a soft, tinted shadow; none in dark). Popovers and menus: `--shadow-1`. Dialogs and sheets: `--shadow-2` and a scrim. Hover lift: `--shadow-lift` |

### 5.5 Motion

| Rule | Value |
|---|---|
| Rise-in | Content rises in once: opacity 0 → 1 and `translateY(10px)` → 0 over 620 ms (`--dur-rise`) on `cubic-bezier(.23, 1, .32, 1)`; panels stagger by about 50 ms (`--rise-delay`). `Panel` does this itself (class `rise`) |
| State changes | 150, 200 or 280 ms (`--dur-fast`, `--dur-mid`, `--dur-slow`) on the same ease-out |
| Hover lift | Cards with `.lift` rise 1 px (some cards 2 px) with `--shadow-lift`, only on a fine pointer |
| Live dot | A green dot with a soft pulse every 1.8 s |
| Background | Three colour fields drift and cross-fade (34 s drift, 21 s fades) and two glows rise (16 s), for ever |
| What may move | Opacity and transform only |
| Reduced motion | Under `prefers-reduced-motion: reduce` every animation and transition drops to 0.01 ms, scrolling is instant, hover lifts stay put and the live dot is static. **The background drift stays on**, by the owner's explicit choice (owner decision 2): `backdrop.module.css` restores its animations with more specific `!important` rules |

The first draft's rule that nothing loops was changed by owner decision 2 for the background and by the design for the live dot's pulse (which stops under reduced motion).

### 5.6 Iconography

The redesign's own line icons, `web/src/components/icons/design.tsx`, drawn on a 24 px grid at a 1.7 px stroke from the handoff (nav glyphs, search, moon, sun, arrows, check, spark and the brand mark). The earlier Lucide set (`icons/icons.tsx`, ISC licence in `icons/LICENSE`) is still used where a screen needs one of its icons. Icons never carry meaning alone: every status icon sits next to text, and icon-only buttons have an accessible name.

### 5.7 Component inventory

**Shared components** (`web/src/components/ui/`). Most map to a class of the design's `openelip.css`; their styles are in `kit.module.css`, `button.module.css` and `pill.module.css`, tested in `kit.test.tsx`.

| Component | Design class | Props | Notes |
|---|---|---|---|
| `Button` | `.pillbtn` | `variant` `primary` (ink pill; white in dark) / `secondary` (ghost) / `agent` (accent; silver in dark) / `quiet`; `size` `sm` 32 px / `md` 38 px; `isPending`; React Aria `ButtonProps` | Pending keeps the label, adds a spinner and ignores presses |
| `LinkButton` | `.pillbtn` | `href`, `variant`, `size`, `label` (a fuller accessible name) | A link that looks like a button |
| `Panel` | `.pn` | `title`, `sub`, `action` `{href, label}` (the "All matches →" link), `aside`, `slim`, `delay` (rise-in stagger, ms), `className`, `style` | A `<section>` named by its title; rises in once |
| `StatTile`, `StatTiles` | `.stat`, `.stats` | `label`, `value`, `small`; `StatTiles` takes `label` | A description list, so each label names its number. The value must come from a record ("…" while loading) |
| `Segmented` | `.seg` | `label`, `items` `[{href, label, count?, countTone?: "red", current?}]` | Links, so every view is a URL; `aria-current="page"`; scrolls sideways on a phone. `segmentedClass` styles React Aria tabs the same way |
| `Tag`, `CountBadge` | `.tag` (`.g`, `.r`, `.i`), `.n` | `Tag`: `tone` `neutral` / `ok` / `bad` / `accent` / `warn`, `icon`. `CountBadge`: `tone` `bad` / `ok` | A status tag gets an icon too, or use `Pill` |
| `Pill` | | `tone` | A status chip that always has an icon and text |
| `CompanyBadge` | `.lg` | `name`, `logoUrl` (same-origin), `decorative` (default true) | A 30 px white circle with a hairline: the logo at 18 px, or the initial |
| `Cite` | `.cite` | `href`, `label`, children | A citation chip ("Record 5", "Decision 1"); a link when it can open what it cites |
| `Compose` | `.compose` | `label`, `placeholder`, `value`, `onChange`, `onSubmit`, `sendLabel`, `rows` | Enter sends, Shift+Enter is a new line; nothing is sent when empty |
| `QuestionChips` | `.qs` / `.qk` | `label`, `questions`, `onPick` | Suggested questions with a spark; one sideways row on a phone |
| `Steps` | `ol.steps` | `label`, `steps` `[{label, state: "done" / "current" / "todo", href?}]` | Done steps show a check and link back; the current one has `aria-current="step"` |
| `Timeline` | `.timeline` / `.tl` | `label`, `items` `[{key, tone?: "ok" / "bad", children}]` | A rail with a ring per event |
| `DataTable` | `.tbl` in `.tblwrap` | `label`, `maxHeight`, children (`<thead>`, `<tbody>`) | Scrolls both ways inside its panel with a sticky header; the box is focusable |
| `TitleBlock` | | eyebrow, title, lede, cells, actions | A page head with a row of small stat cells |
| `EmptyState`, `ErrorState` | `.empty` | `EmptyState`: children, `action`. `ErrorState`: `what`, `error`, `onRetry` | A sentence and one action; Retry |
| `TextField`, `CrewPlate`, `LocalTime`, `Count` | | | A labelled field; a crew member's mark; a time in the viewer's zone; a locale count |

**Charts** (`web/src/components/charts/`, tested in `charts.test.tsx`). Hand-written SVG and CSS, no chart library. Every chart has `role="img"` and an accessible name that states its numbers.

| Chart | Props | Draws |
|---|---|---|
| `SegmentMeter` | `met`, `total`, `label` (default "{met} of {total} required items met"), `className`, `style` | One cell per item, the met ones filled with `--chart-on`. Nothing for a total of 0 |
| `MeterLegend` | `on`, `off` | The meter's key: a filled and an empty swatch, each with words |
| `Donut` | `slices` `[{label, value, tone}]`, `caption`, `label`, `size` (default 132) | One arc per slice with a hairline gap, the total in the middle; zero slices are left out; an empty ring with 0 when there is no total |
| `ProgressRing` | `value`, `total`, `label`, `size` (default 56), `center` | The done part in the accent and a hairline track, "value/total" in the middle |
| `ShareBar` | `parts` `[{label, value, tone}]`, `label`, `height` | A stacked bar, each part's width its share of the total |
| `BarChart` | `bars` `[{label, value}]`, `label`, `height` (default 96), `unit` | One column per value, scaled to the largest |

`tone` is a name (`accent`, `red`, `green`, `grey`, `amber`, `violet`, `ink`, `teal`, `rose`) mapped to a `--chart-*` token by `tones.ts`, so dark mode turns every chart silver and muted with no work in the chart. Some screens draw their own small SVG charts in their feature folder from the same tokens: the fit ring on match cards, the Why not donut (with a selected group), the runs status bar, the recorder's start-time dot chart, the evals coverage ring and history columns, the Trust flow diagram and retention bar, and the answer-deadline strip.

**Shell** (`web/src/components/shell/`): `Backdrop` (the drifting glows and grain, `aria-hidden`), `SiteHeader` and `RegisterNav` (sidebar, phone header, Menu, phone tab bar), `ThemeToggle` (`ThemeSwitch` for the sidebar, a React Aria `Switch` named "Dark mode" in both states; `ThemeIconButton` for the phone header), `NavLink`, `SiteFooter` and `FootLine`. Tested in `shell.test.tsx`.

**Patterns kept from before** (`web/src/features/*` and `web/src/ui/patterns/`): the decision card (4.1), evidence highlight (`HighlightedText`, 4.2), diff edit (4.3), autonomy rows (4.4), undo countdown (4.5), consent sheets (4.6), answer clock (4.7), `TimeZoneSelect`, `NativeSelect`.

---

## 6. Content rules

### 6.1 Voice

- Plain, short sentences in the second person ("You owe two answers."). Agents are named by role in mono labels (WRITER, GUARDIAN), never given personalities.
- State what happened and what happens next. "Sent at 09:24." not "Success!".
- No exclamation marks, no praise, no urgency language that the facts do not support.
- The system does not claim to know things it inferred. "The posting does not state pay." not "This job pays well."
- Employers and candidates see the same words for the same states.

### 6.2 Labels for verdicts and statuses

The API sends the codes agreed in the design review (`API.md` sections 1.11 and 1.12); the front end maps each code to one label in `web/src/lib/labels.ts`. A unit test fails if any code in the generated API types has no label.

| Domain | Code | Label | Tone and icon |
|---|---|---|---|
| Requirement verdict | `met`, `partly_met`, `not_met`, `no_evidence` | Met, Partly met, Not met, No evidence | ok check, warn half circle, bad cross, unk question |
| Constraint check | satisfied, unverified | Satisfied, Not stated (unverified) | ok check, unk question |
| Match outcome | `shown`, `introduced`, `withheld`, `filtered` | Shown, Introduced, Withheld, Filtered | |
| Match reason | `top_ranked`, `material_change`, `selected_for_role`, `weak_fit`, `required_not_met`, `below_daily_cap`, `citation_unresolved`, `already_shown`, `job_closed`, `liveness_unverified`, `not_scored`, `not_retrieved`, `hard_constraint`, `injection_suspected` | Top ranked, Changed since you saw it, Selected for a role, Weak fit, A required item is not met, Below today's five, Withheld: a citation did not resolve, Already shown, Job closed, Could not confirm it is still open, Not scored, Not found by search, Filtered by your constraints, Withheld: the posting tried to instruct the AI | |
| Fact | `unconfirmed`, `confirmed`, `rejected`, `superseded` | To review, Confirmed, Rejected, Replaced | warn, ok, unk, unk |
| Fact source | `resume`, `candidate_edit`, `confirmed_proposal` | From your resume, Edited by you, Confirmed from chat | |
| Tailoring edit | verifier `passed`, `discarded`; decision `pending`, `approved`, `rejected` | Shown, Discarded; Undecided, Approved, Rejected | |
| Record proposal | `proposed`, `applied`, `declined`, `expired` | Proposed, Applied, Declined, Expired | |
| Campaign stage | `researching`, `needs_you`, `applied`, `talking`, `interview`, `offer`, `closed` | Researching, Needs you, Applied, Talking, Interview, Offer, Closed | Needs you uses the accent; others neutral |
| Campaign pause reason | `candidate`, `budget_exhausted`, `scam_suspected` | You paused, Budget reached, Possible scam | unk pause, warn, bad |
| Closed reason | `cancelled`, `rejected`, `no_response`, `job_closed`, `offer_accepted`, `offer_declined` | Cancelled, Rejected, No response, Job closed, Offer accepted, Offer declined | neutral |
| Step status | `pending`, `running`, `waiting` (with approval), `waiting` (with `due_at`), `done`, `failed`, `skipped`, `cancelled` | Queued, Running, Needs you, Waiting until 2 Dec, Done, Failed, Skipped, Cancelled | unk, info, warn, unk clock, ok, bad, unk, unk |
| Agent run | `running`, `succeeded`, `failed`, `cancelled` | Running, Succeeded, Failed, Cancelled | info, ok, bad, unk |
| Approval kind | `submit_application`, `send_follow_up`, `twin_answer` | Application packet, Follow up, Twin answer | |
| Approval status | `pending`, `approved`, `rejected`, `expired` | Waiting for you, Approved, Skipped (or "Replaced by your edit" when the note is `edited`), Expired | |
| Follow-up (action and outbox) | see section 4.5 | Scheduled, Sending, Sent, Undone, Blocked, Failed, May have sent | info, info, ok, unk, bad filled, bad, warn |
| Autonomy level | `ask_first`, `tell_me_after`, `never` | Ask me first, Tell me after, Never | |
| Policy decision | `allow`, `ask`, `deny` | Allowed, Needs your approval, Denied | |
| Guardian check | `citations`, `consent`, `scope`, `budget`, `injection`, `rate_limit`; result passed or blocked | Citations, Consent, Scope, Budget, Injection, Rate limit; Passed, Blocked | ok, bad filled |
| Guardian reason | `citation_unresolved`, `unsupported_claim`, `consent_missing`, `constraint_conflict`, `employer_blocked`, `topic_not_open`, `restricted_data`, `budget_exhausted`, `injection_suspected`, `limit_reached` | A citation did not resolve, Not supported by your record, Consent missing, Conflicts with your constraints, Employer blocked, Topic not open to the Twin, Restricted data, Budget reached, Possible injection, Limit reached | |
| Introduction (candidate side) | `asked`, `accepted`, `declined`, `expired`, `withdrawn` | Waiting for you, You accepted, You declined, Expired (no reply in 7 days), Withdrawn (role closed) | |
| Introduction (employer side, derived) | owed, overdue, `employer_answer` `yes` or `no` | Owed, Overdue, Answered yes, Answered no | section 4.7 |
| Role | `draft`, `open`, `closed` | Draft, Open, Closed | |
| Organization member role | `owner`, `admin`, `member` | Owner, Admin, Member | |
| Twin topic permission | `answer`, `ask_me`, `never` | Answer, Ask me, Never | |
| Twin question (derived) | `answered`, `waiting_for_candidate`, `relayed`, `declined` | Answered, Waiting for you (candidate) or Asked the candidate (employer), Relayed, Declined | |
| Agent token | `active`, `revoked`, `expired` | Active, Revoked, Expired | |
| Signal side | `candidate`, `organization` | From the candidate, From the employer | |
| Long-running work | `queued`, `running`, `succeeded`, `failed` | Queued, Running, Done, Failed | |
| Eval | passed, failed, not run | 5/5 passed, 3/5 (failed), Not run yet | |

### 6.3 Uncertainty and "not stated"

| Situation | Wording | Never |
|---|---|---|
| The job posting does not say | "Not stated in the posting" | "N/A", a dash, a guessed value |
| The record has nothing for it | "No evidence in your record" | "Missing", "You lack" |
| The system could not determine it (location parse) | "Unknown" | Defaulting to a country |
| A constraint the candidate did not set | "Not set (not enforced)" | Treating it as "any" without saying so |
| A metric with no recorded run | "Not measured yet" | 0, a placeholder number |
| A check that has not run | "Not checked yet" | A green tick |
| A preference that cannot be enforced | "A preference, not a guarantee" | Silence |

### 6.4 Error messages

Pattern: what failed, what was kept, what to do. "Could not save the follow-up. Your draft is kept. Try again." Error codes are those in `API.md` section 1.11; each maps to a message in `labels.ts`.

| Code | Message (or behaviour) |
|---|---|
| `400 invalid_request`, `422 validation_failed` | Field errors attach to the named fields; a summary at the top of the form receives focus |
| `401 unauthenticated` | Sign-in dialog over the page (section 3.0) |
| `401 code_invalid` | "That code does not match or has expired." |
| `403 consent_required` | The consent sheet for `details.purpose` (section 3.0) |
| `403 forbidden`, `404 not_found` | "You do not have access to this, or it does not exist." |
| `409 already_resolved` | The card or row shows the earlier decision |
| `409 preview_changed` | "What would be shared changed. Review it again." |
| `409 budget_exhausted` | "This campaign reached its budget. Raise the budget to continue." |
| `409 conflict` with `details.state` `answers_overdue` | "New introductions are paused until overdue answers are given." |
| `409 conflict` (other), `412 version_conflict` | "This changed in another tab or by an agent. Showing the latest." |
| `409 request_in_progress` | The control stays pending; the client retries with the same idempotency key |
| `410 job_closed` | "This job has closed." |
| `413 payload_too_large`, `415 unsupported_media_type` | The limit or accepted types, stated |
| `422 constraint_not_enforceable` | Offer to save it as a preference (section 3.2) |
| `422 violates_constraint` | "That conflicts with one of your hard constraints." with the constraint named |
| `422 pay_range_required`, `422 requirements_unconfirmed` | The publish requirement, stated beside Publish |
| `422 autonomy_not_allowed`, `422 topic_locked` | The row reverts and shows its lock reason |
| `422 quota_exhausted` | "No serious-interest signals left this week. They reset on Monday (UTC)." |
| `429 rate_limited` | "Too many requests. Try again in a few minutes." |
| `500 internal_error`, unknown codes | "Something went wrong on the server. Nothing was sent. Try again, and if it repeats, the request id is r_8f2c." |
| `503 ai_disabled` | The AI-off state (section 3.0) |
| `503 dependency_unavailable` | "A service this needs is unavailable. Try again shortly." |

The request id comes from the API envelope's `meta` and lets the instance operator find the trace without the message text (PLT-07).

### 6.5 Numbers, money and units

- Formatting uses `Intl.NumberFormat` with the person's locale, so `en-IN` groups as 30,00,000 and `en-US` as 3,000,000.
- Money always carries its currency code ("INR 30,00,000 a year", "USD 0.41"). Pay ranges state the period. Model cost shows two decimals, or three below USD 0.01.
- Counts are exact up to 9,999, then compact ("12.4K") with the exact value available on focus.
- Durations: "41 s", "3 m", "2 h 10 m", "3 days". Business days are labelled as such when they differ from calendar days ("3 business days").
- Percentages appear only beside the values they come from ("USD 0.41 of USD 0.75, 55%", example values).

### 6.6 Dates and time zones

- Times display in the viewer's time zone with its short name when it could be ambiguous: "22 Nov 06:12 IST". The candidate's brief time zone is stored with the record (captured in onboarding) and shown wherever "07:00" is promised.
- Relative times are used only under 24 hours and only beside the absolute time in detail views ("3 h ago, 22 Nov 06:12"). Every time is a `<time datetime="...">` element with the full ISO value.
- Dates use day, short month, and year when not the current year: "22 Nov", "3 Mar 2025". No numeric-only dates (03/04 is ambiguous across locales).
- Due times on the answer clock show the employer organization's time zone, which the employer sees, and the candidate sees their own.

---

## 7. Accessibility

Target: WCAG 2.2 level AA on every screen (UI-02). Success-criterion numbers below are from the W3C WCAG 2.2 Recommendation (https://www.w3.org/TR/WCAG22/); the text was not re-fetched on 2026-11-22.

### 7.1 Rules per pattern

| Pattern | Requirement | Criteria |
|---|---|---|
| All pages | One `h1` per page; landmarks `header`, `nav`, `main`; a skip link to `main`; page titles name the screen and the item ("Acme Co. match, OpenElip") | 1.3.1, 2.4.1, 2.4.2 |
| Sticky header and phone bottom bar | `scroll-padding-top` and `scroll-padding-bottom` equal to their heights so a focused element is never hidden behind them | 2.4.11 Focus Not Obscured (Minimum) |
| Focus ring | 2 px solid `--accent-strong` (light) or `--accent` (dark) with 2 px offset, on every focusable element, via `:focus-visible` | 2.4.7, 1.4.11 |
| Targets | At least 24 by 24 px with spacing; 40 px on phone layouts | 2.5.8 Target Size (Minimum) |
| Decision card | Card is an `article` labelled by its title; actions are real buttons in reading order: primary, edit, skip | 1.3.2, 4.1.2 |
| Evidence table | React Aria Table with row selection; arrow keys move between rows, Enter or Space selects; selecting announces the highlight through a polite live region; the text panes are labelled regions | 2.1.1, 4.1.3 |
| Highlights | `<mark>` with outline as well as background; a text prefix "Cited:" for screen readers | 1.4.1, 1.4.11 |
| Diff viewer | "Removed:" and "Added:" prefixes as visually hidden text; decisions are radio groups with visible state text | 1.4.1, 1.3.1 |
| Campaign board | Each column is a React Aria GridList labelled with the stage and count; Tab moves between columns, arrow keys within a column; every card has a "Move to..." menu, so no drag is needed | 2.1.1, 2.5.7 Dragging Movements |
| Autonomy dial | Each row is a radio group with a visible group label; locked options are disabled and their reason is visible text tied by `aria-describedby` | 1.3.1, 3.3.2 |
| Undo window (follow-up emails) | The countdown text updates without announcements; the toast is in a polite live region announced once; Undo is reachable by keyboard before the toast hides and remains on the timeline | 2.2.1, 4.1.3 |
| Consent sheet | Modal dialog with focus trapped and returned to the trigger on close; initial focus on the title; Escape equals "Not now" | 2.4.3, 2.1.2 |
| Answer clock | Tone plus text ("Overdue", "1 day"); announcements only on crossing a tone boundary | 1.4.1, 4.1.3 |
| Live status | Crew changes and stage changes are summarised in a polite live region at most once every 5 seconds; chat answers are announced once when complete, not per token | 4.1.3 |
| Chat panel | The "Ask the agent" control is in the same place on every candidate screen | 3.2.6 Consistent Help |
| Sign-in | Paste allowed into the code field; `autocomplete="one-time-code"`; no puzzles | 3.3.8 Accessible Authentication (Minimum) |
| Onboarding | Facts read from the resume are not asked for again in the intake | 3.3.7 Redundant Entry |
| Forms | Visible labels; errors in text next to the field and in a focused summary; required fields marked in text | 3.3.1, 3.3.2, 3.3.3 |
| Colour | Every status has text and an icon; all text pairs meet the ratios in section 5.2 | 1.4.1, 1.4.3, 1.4.11 |
| Reflow and zoom | No horizontal scrolling at 320 CSS px except the data tables, which scroll inside their own region with a visible label | 1.4.10, 1.4.4 |
| Shortcuts | No single-character keyboard shortcuts | 2.1.4 |
| Motion | Reduced motion honoured (section 5.5); nothing flashes | 2.3.1, 2.3.3 (AAA, followed anyway) |

### 7.2 How it is tested

1. **Automated, every route, both themes.** Playwright visits every route in the seeded demo and runs `@axe-core/playwright` with the WCAG 2.0, 2.1 and 2.2 A and AA tags. Any violation fails CI.
2. **Keyboard pass, scripted.** For each pattern in 7.1 a Playwright test drives it with the keyboard only (Tab, arrow keys, Enter, Space, Escape) and asserts focus position and outcome: approve a decision, select an evidence row, move a board card through its menu, change a dial row, undo a message, accept a consent sheet.
3. **Component checks.** Testing Library queries by role and accessible name, so a component without a proper name fails its own test.
4. **Manual, per release.** One pass with NVDA on Windows and VoiceOver on iOS through onboarding, Today, a match, and the consent sheet, recorded as a checklist in the pull request. Automated tools catch only part of WCAG; this pass covers announcements and reading order.
5. **Zoom and reflow.** Visual tests at 320 px width and at 200% text size.

---

## 8. Responsive behaviour

### 8.1 Breakpoints

As built (`rem` at a 16 px root). The phone layout is the reference of the two phone designs (`30-phone-today`, `30-phone-match`, 390 × 844).

| Width | What changes |
|---|---|
| Below 40rem (640 px) | Grids collapse to one column; stat tiles stack; tables scroll sideways inside their panel; segmented controls and tab strips scroll sideways instead of wrapping; question chips sit in one scrolling row |
| 40rem to 64rem | Two-column grids where a screen sets them (48rem and 56rem steps are used by some screens); still the phone shell |
| Below 64rem (1024 px) | The phone shell: header with icon buttons and Menu, one frosted sheet, the bottom tab bar (Today, Applications, Jobs, Record), scroll padding so a focused element never hides under the header or the bar (WCAG 2.4.11) |
| 64rem and wider | The window with the sidebar (2.3); content in a 1040 px column (820 px on Home and onboarding) |

**No long pages** (IMPLEMENTATION_BRIEF layout rules): each desktop screen is meant to fit in about 900 to 1050 px at 1440 × 900. Long content is split by tabs or a section list (match, job, record, campaign, settings, evals), side-by-side columns, pagination (Why not, ten rows), "Show N more", and tables that scroll inside their panel with a sticky header. Every tab and section is in the address, so nothing becomes unreachable. Whether every screen meets the height target has not been measured for this document.

### 8.2 Phone layouts

```
Today (phone)                 Match (phone)
+------------------------+    +------------------------+
| [mark] OpenElip (o)(=) |    | [mark] OpenElip (o)(=) |
|------------------------|    |------------------------|
| SATURDAY, NOV 28       |    | Today / Matches / Acme |
| Good evening.          |    | Senior Backend Eng.    |
| Fit across today's five|    | [Start campaign] [...] |
|  Acme  [#####---] 5/8  |    | <Overview|Evidence|Job>|
| Screened out  (23)     |    | Required items met 5/8 |
| Needs you  [Review pkt]|    | [##|##|##|##|##|  |  ] |
| <* chip  * chip  * ch> |    | Posting facts          |
| [ Ask about...     (^)]|    |  Location  Remote  Pay |
|------------------------|    |------------------------|
| Today  Appl  Jobs  Rec |    | Today  Appl  Jobs  Rec |
+------------------------+    +------------------------+
Example content.
```

---

## 9. Front-end architecture

### 9.1 Verified versions (checked 2026-11-22)

| Package | Version | Source |
|---|---|---|
| `next` | 16.4.6 (16.4 released 2026-10-06; patch releases since, including the November security release) | https://registry.npmjs.org/next/latest, https://nextjs.org/blog |
| `react`, `react-dom` | 19.3.1 (19.3.0 released 2026-09-09) | https://registry.npmjs.org/react/latest, https://react.dev/versions |
| `react-aria-components` | 1.22.1 | https://registry.npmjs.org/react-aria-components/latest |
| `@tanstack/react-query` | 5.108.2 | https://registry.npmjs.org/@tanstack/react-query/latest |
| `openapi-typescript` (dev) | 7.13.0 | https://registry.npmjs.org/openapi-typescript/latest |
| `openapi-fetch` | 0.17.0 | https://registry.npmjs.org/openapi-fetch/latest |
| `vitest` (dev) | 5.1.1 | https://registry.npmjs.org/vitest/latest |
| `@testing-library/react` (dev) | 16.3.3 | https://registry.npmjs.org/@testing-library/react/latest |
| `@playwright/test` (dev) | 1.65.1 | https://registry.npmjs.org/@playwright/test/latest |
| `@axe-core/playwright` (dev) | 4.14.0 | https://registry.npmjs.org/@axe-core/playwright/latest |

Facts verified from official pages on 2026-11-22:
- Next.js 16 renamed `middleware.ts` to `proxy.ts`, which runs on the Node.js runtime; Turbopack is the default bundler; the minimum Node.js version is 20.9 (the machine runs Node 22); supported browsers are Chrome 111+, Edge 111+, Firefox 111+, Safari 16.4+; `params`, `searchParams`, `cookies()` and `headers()` are async; React Compiler support is stable but off by default (https://nextjs.org/blog/next-16).
- The Next.js authentication guide recommends only optimistic, cookie-only checks in `proxy.ts` and secure checks close to the data; session cookies `HttpOnly`, `Secure`, `SameSite=Lax`; and warns that layouts do not re-run auth checks on navigation (https://nextjs.org/docs/app/guides/authentication, page last updated 2026-09-16).
- TanStack Query's App Router pattern: create a `QueryClient` in a Server Component, fetch, wrap client components in `HydrationBoundary` with `dehydrate(queryClient)`, and set a default `staleTime` above zero (the guide's example is 60 seconds) to avoid an immediate refetch on the client (https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr).
- React Aria supports keyboard and screen-reader drag and drop in ListBox, GridList, Tree and Table (https://react-aria.adobe.com/dnd). It is not used in v1 (section 3.6) but remains available.

Unverified, to check in the platform phase: whether the reverse proxy passes server-sent events through without buffering (Phase 1); whether React Aria's Toast is stable (the plan below does not depend on it); the shipped size of `openapi-fetch` and of the React Aria components used (measured with the bundle analyzer, not assumed).

### 9.2 Choices and the alternative each one beat

| Need | Choice | Alternative considered | Why this one |
|---|---|---|---|
| Styling | CSS Modules plus `tokens.css` | Tailwind CSS | The design system is already CSS variables; modules are built into Next.js; no class-name vocabulary to learn; one less dependency. Cost: more CSS files, solved by sharing tokens and a few layout utilities in `base.css` |
| Primitives | React Aria Components | Radix Primitives, Base UI | Covers table with row selection, grid list, radio group, menu, dialog and tabs with tested keyboard and screen-reader behaviour in one package; Radix has no table or grid list |
| Server state | TanStack Query | Server Components with `router.refresh()` only; SWR | Live-event invalidation, optimistic updates with rollback and polling fallback are built in |
| API client | `openapi-typescript` + `openapi-fetch` | Hand-written fetch wrappers; heavier generators | Types come from FastAPI's schema, so a changed endpoint fails the type check; the runtime is a thin fetch wrapper |
| Forms | React 19 form actions, native validation, server field errors | React Hook Form with Zod | The API validates with Pydantic and returns field errors; a second schema in TypeScript would drift. Revisit if a form grows beyond about 15 fields |
| Global client state | None (React context for theme and the event stream only) | Zustand, Redux | Server state lives in the query cache; URL state in the URL; what remains is local |
| Charts | Hand-written SVG and CSS charts (`components/charts`) | A chart library | Six small charts of counts the app holds (section 5.7); each is a few dozen lines with its accessible name built in |
| Dates | `Intl.DateTimeFormat`, `Intl.RelativeTimeFormat` | date-fns, Day.js | The platform covers formatting; date arithmetic (due times) happens on the server |

### 9.3 Folder structure (by feature)

```
web/
  next.config.ts               build settings only (the reverse proxy routes /v1/*)
  public/grain.png             the grain texture (256 x 256, tiled at 128 px)
  src/
    proxy.ts                   optimistic auth redirect (cookie present or not)
    app/                       routes only; thin files that compose features
      layout.tsx               Instrument Sans, theme script, Backdrop, providers, command bar, the shell
      page.tsx  jobs/  jobs/[id]/  trust/  sign-in/  unsubscribe/  local-session/  setup/  onboarding/
      app/                     URL prefix /app
        today/  agent/  matches/[id]/  matches/[id]/tailor/  campaigns/  campaigns/[id]/
        record/  settings/  settings/deleted/
      hire/                    layout.tsx (the hiring frame); roles/  roles/new/  roles/[id]/
                               shortlist/[roleId]/  answers/  team/
      control/                 runs/  recorder/  evals/  costs/
    components/
      shell/                   Backdrop, SiteHeader, RegisterNav, ThemeToggle, NavLink, SiteFooter, FootLine
      ui/                      the shared kit (section 5.7): Button, Panel, StatTile, Segmented, Tag, Steps, ...
      charts/                  SegmentMeter, Donut, ProgressRing, ShareBar, BarChart, Legend, tones
      icons/                   design.tsx (the redesign's icons), icons.tsx (Lucide) and LICENSE
    features/                  one folder per screen or backend area
      today/  matches/  match-detail/  tailor/  campaigns/  applications/  record/  onboarding/
      recorder/  control/  hiring/  introductions/  settings/  privacy/  autonomy/  trust/  jobs/
      chat/  agent/  command/  brief/  consent/  local/  auth/
        each has its components, queries.ts or api.ts (query keys and hooks), *.module.css, *.test.tsx
    ui/patterns/               HighlightedText, TimeZoneSelect, NativeSelect
    lib/
      api/                     schema.d.ts (generated), client, errors, server
      theme.ts  themeScript.ts  labels.ts  format.ts  wordDiff.ts  product.ts  query.ts
    styles/                    tokens.css, global.css, tokens.test.ts
  tests/
    e2e/                       Playwright flows and axe checks
```

The `app/app/` folder produces the `/app` URL prefix required by OVERVIEW.md; it looks odd but is plain Next.js routing. Shared pieces live in `components/` (shell, kit, charts, icons) and `ui/patterns/`.

### 9.4 State-management rules

| Kind | Where it lives | Rule |
|---|---|---|
| Server state (anything the API owns) | TanStack Query cache | One query-key factory per feature in `queries.ts`; the event map invalidates by key, never by string literal |
| URL state | Search params and route segments | Anything a person might want to reload, share or go back to: tab, filter, selected row, open decision, step, search query |
| Form state | The form element and `useActionState` | Not mirrored into other stores |
| Local UI state | `useState` in the component | Open or closed, hover, which pane is visible on phone |
| Cross-cutting client state | Two React contexts: theme and event-stream status | Nothing else is global |

Derived values (counts, "meets 4 of 5") are computed from server data during render, not stored.

### 9.5 Server and client rendering

| Renders on the server | Renders on the client |
|---|---|
| Public pages (`/`, `/jobs` results, `/trust`) | Anything that changes after first paint: crew rows, timelines, countdowns, the chat panel |
| Each signed-in page's first paint: the page is a Server Component that fetches through the typed client (forwarding the session cookie), prefetches into a `QueryClient`, and passes it down with `HydrationBoundary` | Interactive patterns: decision cards, evidence table selection, diff decisions, dial rows, sheets and dialogs |
| Static text panes (job text, resume lines) where no interaction is needed | Highlight marks are applied on the client over the server-rendered text |

`/` and `/trust` are rendered at request time if their content depends on configuration (the provider list does). Cache Components (`cacheComponents`) stay off in v1: almost every page is per-person, and the simpler default (dynamic when it reads cookies) is easier to explain. The React Compiler also stays off in v1 because it adds Babel to the build; it can be turned on later without code changes.

### 9.6 Authentication on the client

1. Sign-in uses `/v1/auth`; the API sets an `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/` session cookie and returns no token. The browser never sees a token. Sessions last 30 days from last use and at most 90 days.
2. One reverse proxy in Docker Compose routes `/v1/*` and `/mcp` to the API and everything else to the web app, so the browser calls the API on the same origin. There is no Next.js rewrite. `EventSource` sends the cookie with no extra work.
3. `proxy.ts` (Next.js's request hook, unrelated to the reverse proxy) only checks that a session cookie exists and redirects to `/sign-in?next=` if not. It never decides access.
4. Server Components call a `getSession()` helper in `lib/api` that asks `GET /v1/me` (forwarding the cookie); the result carries the person's surfaces (candidate, organization memberships with their roles) and the `capabilities` list used for the AI-off state.
5. CSRF protection is `SameSite=Lax`, JSON-only writes and the required `Idempotency-Key` header, which a cross-site form post cannot send.
6. `401` opens the sign-in dialog over the current page; `403` shows the forbidden state or a consent sheet (section 6.4).

If the reverse proxy buffers server-sent events (to verify in Phase 1), the fix is the proxy's buffering setting, not cross-origin calls from the browser.

### 9.7 Live events the UI needs

The names were fixed in the design review and are used in section 4.8.

| Stream | Events |
|---|---|
| Per-user stream, `GET /v1/control/stream` | `snapshot`, `campaign.stage`, `step.status`, `recorder.step`, `approval.status`, `action.status`, `cost.updated`, `introduction.status`, `twin.message`, `error` |
| Chat reply stream, `GET /v1/chat/sessions/{session_id}/messages/{message_id}/stream` | `message.start`, `text.delta`, `tool.start`, `tool.result`, `citation`, `proposal`, `message.snapshot`, `message.end`, `error` |
| Polled, not streamed | Brief ready, match run finished, document extraction progress, export ready, eval run finished |

### 9.8 Data the screens expect that is easy to miss

Agreed in the design review and listed here so the screens can be checked against `API.md` and `DATA_MODEL.md`:

- `capabilities` (tasks with a configured provider) in `GET /v1/me`; `/jobs` reads `meta.mode` from `/v1/jobs` to know whether results are keyword-only; `/trust` reads `/v1/privacy/subprocessors`.
- Reason codes for every withheld or filtered job and for every Guardian block (`API.md` section 1.12).
- Requirement character spans tied to a job content version; fact spans as character ranges into the extracted resume text, from which the UI finds the containing line.
- The count of discarded tailoring edits with their discard reasons and recorder references.
- Server-computed `answer_due_at` for introductions and `undo_until` for follow-ups.
- For each autonomy action type: allowed levels and the lock text, plus the default campaign budget, from `GET /v1/autonomy`.
- The frozen `share_preview` and its hash for each introduction, used for both the consent sheet and the shortlist.
- Source board and last-verified time on every job; unknown location as "unknown", never a guess.
- The person's time zone (`users.timezone`, confirmed at onboarding) and the organization's (`organizations.timezone`). There is no locale column: the browser's locale formats dates and numbers.
- Remaining serious-interest signals this week from `GET /v1/signals`.
- Eval results with run id, date, commit and model; costs from the ledger by campaign, task and month.
- A request id in every error envelope.

### 9.9 Error boundaries

- `app/global-error.tsx` replaces the root layout when it fails; it shows a plain page with the request id if any.
- Each surface layout has an `error.tsx` so a failure in one route keeps the rail and navigation working.
- Data errors inside a page are not exceptions: query errors render the `ErrorState` in the affected region (section 3.0), with Retry calling the query's `refetch`.
- `not-found.tsx` handles unknown routes and ids; a 404 from the API on an item the person cannot see renders the same page, so existence is not revealed.

---

## 10. Performance budgets

All values are **targets**, not measurements. They are checked on the seeded demo (DOC-02).

| Metric | Target | How it is measured |
|---|---|---|
| Largest Contentful Paint, `/` and `/jobs` | 2.5 s or less at the 75th percentile, mobile profile | Lighthouse mobile run on each release against the compose stack |
| Largest Contentful Paint, `/app/today` | 2.5 s or less, mobile profile | Same, signed in with a seeded candidate |
| Interaction to Next Paint | 200 ms or less | Lighthouse timespan on decision approve, evidence row select, dial change |
| Cumulative Layout Shift | 0.1 or less | Lighthouse; skeletons match final layout |
| First-load JavaScript, public routes | 130 kB gzipped or less (assumption to revisit after the first build) | Next.js bundle analyzer (introduced in 16.1) per release |
| First-load JavaScript, signed-in routes | 220 kB gzipped or less (assumption) | Same |
| Live event to visible change | 1 s or less after the server emits | Playwright test that triggers a step change and times the crew row update |
| `/jobs` search response shown | 500 ms or less from submit on a local stack | Playwright timing; the API's own search time is measured by the backend |

When a budget is missed, the release notes say so with the measured value. No budget number is published as achieved until measured (invariant 8).

---

## 11. Testing

| Layer | Tool | What it covers |
|---|---|---|
| Unit | Vitest 5 | `wordDiff`, formatters (money, counts, dates, time zones), label maps (every API code has a label), the event-to-query map, countdown display rules |
| Component | Vitest with Testing Library React and jsdom | Every pattern in section 4 in each state: decision card actions and receipts, evidence selection, diff decisions and discarded count, dial locks, consent sheet contents, answer clock tones, unknown labels. Queries by role and accessible name. The API client is replaced by a fake `fetch` passed to `openapi-fetch`, so no mocking library is needed |
| Type contract | `tsc` over the generated `schema.d.ts` | CI regenerates the schema from the backend and fails if it differs from the committed file or if code no longer type-checks |
| End to end | Playwright 1.65 against `docker compose up` with the seeded demo and the gateway's deterministic fake model provider | Journeys: sign-in with a code from the test mailbox, AI processing consent and onboarding to first matches, approve a packet and record Applied, accept an introduction through the consent sheet, undo a follow-up inside the window, cancel a campaign, Guardian budget pause and resume, employer intake to publish, shortlist answer with reason, Twin question answered by the candidate's reply, export, and delete with an emailed code |
| Accessibility | `@axe-core/playwright` 4.14 plus scripted keyboard passes | Section 7.2 |
| Visual regression | Playwright `toHaveScreenshot` | Every route at 360, 768, 1024 and 1440 px wide, in light and dark, with reduced motion on and live data frozen by the seeded demo. Baselines are committed and reviewed in pull requests |
| Invariant checks in the UI | Playwright | No job that violates a seeded hard constraint appears on any candidate page; no candidate identity appears on `/hire/roles/[id]` preview; every number on `/control/evals` links to a run |

The redesign added unit tests for its foundation: `src/styles/tokens.test.ts` (the two dark blocks match, every light colour has a dark value, no blue in dark, the design's key values), `components/ui/kit.test.tsx`, `components/charts/charts.test.tsx` (each chart's accessible name states its numbers), `components/shell/shell.test.tsx`, and a test file beside each rebuilt screen. The visual-regression row above is a target: no screenshot baselines are committed. Counts and how to run them are in [TESTING.md](TESTING.md).

Flaky-test rule: a test that fails without a code change is fixed or deleted within the week; it is not retried silently.

---

## 12. Requirement traceability

Every v1 requirement is listed, including the two added by the design review (TRU-05, GRD-07). "No screen" means the requirement is met outside the web app; the reason is given.

| Id | Screen | Control or element |
|---|---|---|
| PLT-01 | `/` | The app loads at the compose stack's web address; no dedicated control |
| PLT-02 | `/sign-in`, account menu | Code form; Sign out |
| PLT-03 | All writes | Idempotency key per decision and form submit (4.1, 9.6) |
| PLT-04 | `/control/costs` | The person's cost by task and model from the ledger |
| PLT-05 | `/trust` | Provider list reflects the instance operator's configuration |
| PLT-06 | No screen | Queue internals; a failed step shows as Failed in `/control/runs` |
| PLT-07 | No screen | Errors show request ids, never content (6.4) |
| PLT-08 | No screen | CI; the front-end jobs are listed in section 11 |
| IDX-01 to IDX-03 | `/jobs` | Validated; results are open, de-duplicated jobs |
| IDX-04 | `/jobs` | Search box, country and remote filters |
| IDX-05 | `/jobs`, `/jobs/[id]`, Today, match detail | Source and "Verified open" time |
| IDX-06 | `/jobs`, `/jobs/[id]`, match detail | "Location: unknown" |
| IDX-07 | Today | "Verified open" time on brief matches |
| IDX-08 | `/jobs/[id]`, match detail | Highlight spans (4.2) |
| IDX-09 | No screen | The instance operator's command line |
| REC-01 | `/onboarding` step 3 | Fact list with source lines |
| REC-02 | Onboarding, `/app/record` | Confirm, Fix, Reject |
| REC-03 | Onboarding step 4, `/app/record` | Guided constraint cards with restatement and Confirm |
| REC-04 | Onboarding steps 4 and 5, `/app/record` | "A preference, not a guarantee" notice |
| REC-05 | `/app/record` | Edit any field; change log |
| REC-06 | Onboarding step 3, `/app/record` documents | Hidden-text warning with what was removed |
| REC-07 | Onboarding, chat | "We do not keep this in your record." notice (scope per G4) |
| MAT-01 | Today, match detail, why-not | Violating jobs never rendered; why-not shows "Filtered by your constraints" |
| MAT-02 | Today | At most five match cards; zero state |
| MAT-03 | Match detail, shortlist | Evidence table with four verdicts |
| MAT-04 | Match detail | Row selection highlights both texts |
| MAT-05 | Why-not, match detail | "Withheld: a citation did not resolve" |
| MAT-06 | Today `?view=why-not` | Reason-code groups |
| MAT-07 | Today, match detail | "Changed since you saw it" with summary |
| MAT-08 | Match detail | Save; Dismiss with reason; proposal card |
| BRF-01 | Today, onboarding step 6, Settings | Brief time and time zone; "Brief sent" line |
| BRF-02 | Today | Decisions, introductions and "What was done" |
| BRF-03 | Settings, `/unsubscribe` | Daily, weekly, paused; one-click unsubscribe |
| CHT-01 | `/app/agent` (3.11) | Answers with ledger citations |
| CHT-02 | `/app/agent` | "Your hard constraints were applied" |
| CHT-03 | `/app/agent`, `/app/record` | Proposal cards, Confirm or Decline |
| CHT-04 | `/control/recorder` | Blocked row with flagged text quoted as data |
| TLR-01 | `/app/matches/[id]/tailor` | Per-edit diff |
| TLR-02 | Tailoring | Discarded count with "why" link |
| TLR-03 | Tailoring | Approve or Reject per edit; Export PDF and DOCX |
| APP-01 | `/app/campaigns` | "Record status..." menu with the five statuses; timestamps on the timeline |
| APP-02 | Campaign detail, Packet tab | Packet contents; Approve packet; submit kit |
| HIR-01 | `/hire/roles` empty state, `/hire/team` | Create organization; invite, change role, remove; claim ownership |
| HIR-02 | `/hire/roles/[id]` | Requirement confirmation; pay range; Publish disabled with reason |
| HIR-03 | `/hire/roles/[id]` | Anonymous preview, bucketed counts only |
| HIR-04 | Today introduction card, consent sheet, Settings | Exact `share_preview`; "No reply by ... counts as no"; Open to introductions |
| HIR-05 | `/hire/shortlist/[roleId]` | Accepted candidates with the shared preview |
| HIR-06 | Shortlist, `/hire/answers`, roles badge | Yes or No with reason; answer clock; "Paused: answers overdue" badge |
| HIR-07 | Settings, Introductions | Blocked employers: add and remove |
| HIR-08 | Consent sheet, shortlist | Candidate signal when accepting; employer signal on accepted introductions; weekly remaining count |
| CMP-01 | `/app/campaigns`, match detail, consent sheet | Board with the seven stages; Start campaign; accepting an introduction starts at Applied |
| CMP-02 | Campaign detail, Dossier tab | Cited dossier |
| CMP-03 | Campaign detail, Today | Approve packet (one action) |
| CMP-04 | Campaign detail, Follow-ups tab; Today | Draft to a typed address with Approve, Edit, Skip |
| CMP-05 | Campaign detail, Prep tab | Coach points linked to gaps |
| CMP-06 | No screen | Backend test; waiting campaigns look unchanged after restarts |
| CMP-07 | Campaign detail | Pause, Resume, Cancel |
| GRD-01 | Settings, Autonomy | Dial rows with allowed levels and lock text |
| GRD-02 | Recorder, runs, timeline | Blocked rows with reason |
| GRD-03 | `/control/recorder` | Step replay with inputs, evidence, checks, cost, outcome |
| GRD-04 | Timeline, toast, Today receipt | Undo for follow-up emails within the window |
| GRD-05 | `/control/costs`, campaign header | Cost per campaign and per month |
| GRD-06 | Campaign detail Crew tab, `/control/runs` | Live step status |
| GRD-07 | Campaign detail, board | Guardian pause banners (budget reached, possible scam); raise budget and resume, or cancel |
| TWN-01 | `/hire/conversations`, shortlist | Ask their Twin; cited answers |
| TWN-02 | `/app/twin`, Today, conversations | Pending `twin_answer` approval answered with a reply |
| TWN-03 | `/app/twin` | Topic rows; current pay and contact locked at Never |
| TWN-04 | `/app/twin` | Full transcript per employer |
| NET-01 | Not built (no agent-token screens or routes yet) | Candidate token (`matches:read`, `explanations:read`); organization token (`twin:ask`, `introductions:request`) |
| NET-02 | `/hire/team`, Today | Organization token's request runs the ordinary ask; each candidate decides on an introduction card |
| NET-03 | Settings and `/hire/team` refused-calls logs, recorder | Refused call rows |
| EVL-01 | `/control/evals` | Gold-set rows with run links |
| EVL-02 | `/control/evals` | Benchmark table (methods with recorded runs only) |
| EVL-03 | `/control/evals` | Wind-tunnel rows for the five personas, including the cooperative control |
| EVL-04 | `/control/evals` | "5/5 passed" rule and scoreboard |
| EVL-05 | All metric components, `/` | "Not measured yet" without a run; ledger figures labelled as measured operational data |
| TRU-01 | Settings, Privacy | Export and download link |
| TRU-02 | Settings, Privacy | Delete account with an emailed code |
| TRU-03 | Settings, Privacy | Audit log linked to recorder |
| TRU-04 | `/trust` | Providers and sub-processors table |
| TRU-05 | Onboarding step 1, Settings Privacy, AI-off state | AI processing consent naming providers; withdraw; features explain why they are off |
| UI-01 | Navigation (2.3), command bar (3.26) | Sidebar groups, phone header and four-item tab bar; Twin and Conversations not built |
| UI-02 | All | Sections 7, 8, 11 |
| UI-03 | Sidebar theme switch, phone header button (2.3, 5.2) | Light and dark; the system's choice until one is stored |
| DOC-01 | `/` footer | Independence statement; README is outside the app |
| DOC-02 | All | Demo banner; the seeded demo drives E2E and visual tests |

---

## 13. Open questions and resolutions

The twelve issues this document raised were settled in the design review; rows 13 to 15 were settled by the owner for the interface redesign. Each is listed with the resolution this document now follows.

| # | Issue as raised | Resolution |
|---|---|---|
| 1 | Routes missing for sign-in, onboarding, tailoring review, unsubscribe and organization members | Adopted. `/sign-in`, `/onboarding`, `/app/matches/[id]/tailor`, `/unsubscribe` and `/hire/team` are canonical (route list in OVERVIEW.md) |
| 2 | No operator or admin role for mission control | One instance operator with no column and no web surface; command line and configuration only. Instance-wide views are v2 (owner decision G8). Operator branches and redacted views were removed from this document |
| 3 | Mission control has two audiences | Mission control shows the signed-in person's own runs, recorder and costs; the eval scoreboard is readable by any signed-in user |
| 4 | Two status vocabularies (APP-01 and CMP-01) | Applications keep APP-01's five statuses; Talking is a campaign stage only; recording an application status moves a linked campaign (section 3.6) |
| 5 | The consent preview must equal what the employer receives | `share_preview` is frozen when the candidate is asked: name, headline, evidence table, confirmed role and education facts; the account email on a yes; no files. The consent sheet and shortlist both render it (sections 4.6, 3.14) |
| 6 | Employer serious-interest signals before consent | Three signals per side per UTC week; candidate signals are seen after acceptance; employer signals only on accepted introductions. Signals before acceptance are owner decision G7 (recommended: not in v1) |
| 7 | Small counts in the anonymous preview could identify a person | Counts below a threshold show as "fewer than 5"; the threshold is owner decision G6 (recommended 5) |
| 8 | No API group for public `/trust` data and capability flags | `capabilities` in `GET /v1/me`; `/jobs` reads `meta.mode`; `/trust` reads `/v1/privacy/subprocessors`. No new endpoint |
| 9 | Sessions and the event stream (`EventSource` cannot send a header; rewrite buffering unverified) | Cookie sessions behind one reverse proxy that routes `/v1/*` and `/mcp`; no Next.js rewrite; Phase 1 verifies the proxy does not buffer server-sent events (section 9.6) |
| 10 | Time zones missing from the entities | `users.timezone` detected at onboarding, confirmed and editable; `organizations.timezone`; no locale column. Business days are Monday to Friday in the organization's time zone, no holidays |
| 11 | No API group for agent-token management | Candidate tokens under `/v1/me/agent-tokens` (Settings); organization tokens under `/v1/orgs/{org_id}/agent-tokens` (`/hire/team`), with the scopes agreed in the design review |
| 12 | Public product name pending | One `PRODUCT_NAME` constant in the web app and `APP_PRODUCT_NAME` in the backend; the name itself remains the owner's call |
| 13 | The redesign's open choices (design/REDESIGN_PLAN.md section 7) | Settled by the owner on 2026-11-29 (design/DECISIONS.md): Today's cards say Review packet and approval happens on the packet; the background drift stays on, also under reduced motion; company marks are official logos fetched and served by the server, with the initial as fallback; local-mode deletion is confirmed by typing DELETE and server mode keeps the emailed code; Why not lists every reason that occurs; ⌘K is a real command bar; the match overview is the `04` layout and the consent screen is `00-onboarding-02`; the font is Instrument Sans |
| 14 | Mono font | The system monospace for ids and keys; Geist Mono is no longer loaded |
| 15 | Hiring intake and shortlist had no design screen | Built by applying the design system to the earlier layouts (sections 3.13, 3.14) |
