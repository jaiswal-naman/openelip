# OpenElip redesign: handoff and implementation plan

| | |
|---|---|
| Status | Plan only. No app code is changed by this step. |
| Date | 2026-11-29 |
| Branch | `feat/redesign` (from `origin/feat/mac-demo-work` at `c62483d`) |
| Design source | The owner's Claude Design artifact "OpenElip Redesign" (40 screens), copied into `design/openelip-handoff/` |

## 0. What is in the handoff folder

| Path | What it is |
|---|---|
| `openelip-handoff/screens/*.dc.html` | All 40 design screens, names kept. They use the design tool's template syntax (`{{ }}`, `<sc-if>`, `<sc-for>`, one `class Component` per screen). Read the markup for structure and copy; read the `renderVals()` data for the example values. |
| `openelip-handoff/canvas.json` | The canvas: 8 pages (groups) and each board's title and size. The groups below follow it. |
| `openelip-handoff/styles/openelip.css` | The current shared design system (artifact asset `/_blob/c3156c0b…`). Every screen links it. |
| `openelip-handoff/styles/openelip.v1.css` | The older version (`/_blob/a1512d9c…`). It is the same minus the mode switch, the dark theme block and the shared onboarding step list. Kept for reference only. |
| `openelip-handoff/assets/grain-256.png` | The grain texture (256x256 noise). `openelip.css` uses it three times: `.rs-bg .grain` (multiply, 0.55), `.win::before` (overlay, 0.9) and `.main::before` (multiply, 0.35), each tiled at 128px. |
| `openelip-handoff/assets/noise-240-unreferenced.png` | A second 240x240 noise tile. Neither CSS file nor any screen references it. It is an earlier upload, kept only so nothing is lost. |
| `openelip-handoff/screenshots/{light,dark}/*.png` | Every screen rendered with the design tool's own runtime in Playwright, light and dark. Desktop is 1440 wide (full page, so tall screens are taller than 900), and phones are 390x844 at 2x. |

In the CSS and the screens the asset links are still `/_blob/<id>` URLs. In the app, grain becomes `web/public/grain.png` (or an inline data URI in `tokens.css`; it is 257 KB, so the file is better).

**Font.** Screens and CSS use **Instrument Sans** from Google Fonts (`family=Instrument+Sans:wght@400;500;600;700`). The name "ISans" does not appear anywhere in the design files; it is short for Instrument Sans. Instrument Sans is by Instrument (Rodrigo Fuenzalida and Jordan Egstad) under the **SIL Open Font License 1.1**. It can ship in an MIT project: the font keeps its OFL licence and the code keeps MIT. Add a line to `NOTICE`. Load it the way Geist is loaded today, with `next/font/google` (`Instrument_Sans`, a variable font), so it is downloaded at build time and no font request leaves the app at run time (the `/trust` page depends on that). Mono text in the design is the system `ui-monospace` stack. Keep Geist Mono as `--font-mono` for figures and ids, or follow the design and drop it. That is a small choice for the owner (section 7).

**Screenshots.** The screenshots rendered faithfully. The artifact type's `dc-runtime.js` is served as the screens' `support.js`, the blobs are served from the saved assets, and the Instrument Sans web font loads from Google. Dark is the screen's own `.themesw` checkbox (or the `.dark` class) turned on. Entrance animations were stopped before capture. The script is `design/openelip-handoff/render.cjs`. It routes `/support.js` and `/_blob/*` to local files, so the artifact type's `dc-runtime.js` must be saved locally first; it is not committed because it belongs to the artifact type. Read it with the Artifact tool, path `artifact-type/dc-runtime.js`. The command is `node render.cjs <screens> <dc-runtime.js> <dir with the blob files named by id> <out>`.

---

## 1. The design system in brief

### 1.1 Character

The look is a frosted-glass window on a soft gradient. Behind everything is a blue-violet light gradient (dark: black with a silver glow) with slow drifting blobs and grain. On top sit one rounded "window" (`.win`, radius 28, blur 42, translucent white) holding a sidebar (`.side`) and a main panel (`.main`, radius 20, translucent white, blur 18). Inside the main panel the content is cards (`.pn`, radius 20, white at 72%, hairline border). The type is Instrument Sans at weight 500 for headings, tight tracking, and large light numerals. There is one accent, indigo `#3d3df2`. The primary button is a black pill (dark: a white pill).

### 1.2 Tokens (read from `openelip.css`; the CSS has no custom properties, so these are the values to lift)

| Token (proposed name) | Light | Dark ("black and silver") |
|---|---|---|
| `--bg` page gradient | `linear-gradient(100deg,#e2e7fc,#edf0fc 46%,#fafbff)` + blobs `#a9b8f4 #cbd2f8 #c3b2f2 #ead2f3 #9fcdf0` | `linear-gradient(135deg,#0b0b0c,#000 48%,#101012)` + silver radial glows |
| `--window` (`.win`) | `rgba(244,246,255,.36)`, border `rgba(255,255,255,.45)`, blur 42 | `rgba(22,22,24,.55)`, border `rgba(255,255,255,.08)` |
| `--main` (`.main`) | `rgba(255,255,255,.55–.74)`, border `rgba(255,255,255,.55–.7)`, blur 18 | `rgba(12,12,13,.72)`, border `rgba(255,255,255,.07)` |
| `--surface` (`.pn`, `.stat`, `.card`) | `rgba(255,255,255,.72)` to `#fff`, border `rgba(11,16,32,.06)` | `rgba(255,255,255,.045)`, border `rgba(255,255,255,.08)` |
| `--text` | `#0b1020` (strong), `#1c2233` (body) | `#ececee` |
| `--muted` | `#5b6275` | `#9d9da5` |
| `--line` | `rgba(11,16,32,.06–.08)` | `rgba(255,255,255,.07)` |
| `--accent` (links, met bars, focus, ring) | `#3d3df2`, hover `#2525c9`, soft `rgba(61,61,242,.08)`, gradient `#6d6df7→#3d3df2` | the indigo is kept for a few marks (`#6d6df7`, `#7b7bf8`). Bars, fills and selected segments become a silver gradient `#f4f4f6→#9a9aa2`. |
| `--primary` button (`.pillbtn`) | `#0b1020` fill, white text | `#f2f2f4` fill, black text |
| `--ok` | `#0b7a45` text, `#12a05c` dot, tint `rgba(18,160,92,.1)` | `#6ee7b7` text, `#34d399` dot |
| `--bad` / needs you (`.tag.r`, `.n`) | `#c7282b` text, `#e5383b` mark, tint `rgba(229,56,59,.09)` | `#fca5a5` |
| `--warn` (partly met) | amber `rgba(245,160,40,…)` hatched | `rgba(245,175,80,…)` |
| Radius | pills 999 · nav 9 · inputs and search 10 · stat 16 · panel 20 · window 28 | same |
| Type scale | h1 34/500/-0.03em · stat 26 · big numbers 30–44 · body 14 · lead 15 · small 12.5 (most used) · label 12 | same |
| Motion | `rs-rise` 620ms entrance on panels, background blobs drift 16–34s **infinite**, live dot pulse 1.8s **infinite**, honoured `prefers-reduced-motion` | same |

All 44 CSS Modules in `web/src` already read only `var(--…)` tokens (no hex values in any module). So **most of the visual change lands by rewriting `web/src/styles/tokens.css`** and the shell. Then each screen is restyled to the new layouts.

### 1.3 Shell

- Left sidebar, 228px: brand; **Search ⌘K** (see section 6); nav groups **Job search** (Today with a count, Applications, Jobs, Your record), **Agents** (Agent runs with a live dot, Flight recorder), **Hiring** (Roles, Answers, Team), **Control** (Costs, Evals, Trust, Settings). At the foot sit a **Dark mode switch** (a two-state switch row) and the **Model key** cell (`openai ···a1b2` with a live dot).
- This is the same grouping as `components/shell/RegisterNav.tsx` today. The differences are:
  - The design drops the "Agent" (chat) nav entry and the "Ask the agent" button. Asking lives in the composer on Today and on `/app/agent`.
  - The design adds Search.
  - The theme becomes a switch instead of the System/Light/Dark menu.
- Main panel: content column `.page` at max 1040px (`.narrow` 820px for onboarding). The page head is an eyebrow (uppercase 12.5px muted), then `h1`, then `lead`. A footer line reads "Independent open-source project. Not affiliated with Elip."
- Phone (390): no sidebar. A top bar shows the brand and a mode icon. The content sits in one frosted sheet (`.phm`), and a **bottom bar holds four items: Today, Applications, Jobs, Record**.

### 1.4 Components seen in the screens → app components

| Design class | What it is | App today | Plan |
|---|---|---|---|
| `.pillbtn`, `.pillbtn.ghost`, `.big` | Primary black pill, ghost pill, 32/36px | `components/ui/Button.tsx` + `buttonStyles.ts` (primary, secondary, quiet) | Restyle the variants. Primary becomes the black pill and secondary becomes the ghost. Keep React Aria. |
| `.tag` (`.g` `.r` `.i`) | Slim status pill | `components/ui/Pill.tsx` | Restyle. Keep icon plus text (FRONTEND_UI 5.7). |
| `.cite` | Citation chip ("Record 5", "Decision 1") | `features/campaigns/CitationChip.tsx` | Restyle |
| `.pn` + `.pn-t` / `.bh` | Card with title and subtitle | Ad hoc in each module | New `components/ui/Panel.tsx` (title, sub, optional link at the right) |
| `.stats` / `.stat` | Stat tiles | `numeral.module.css` | New `StatTile` (label, value, small, `source` prop per FRONTEND_UI principle "numbers come from records") |
| `.seg` / `.tabbar` | Segmented tabs with counts | React Aria `Tabs` per screen | New `SegTabs` wrapper on React Aria Tabs, synced to the URL |
| `.steps` / `.step` | Onboarding stepper (done, current, todo) | `OnboardingFlow.tsx` | New `Stepper` |
| `.tbl` | Hairline table | `ledger.module.css` | Restyle `ledger` |
| `.track` / `.fill`, segment bars, ring and donut | Bars, per-requirement segment strip, progress ring, donut | Hand-written SVG bars | New `SegmentBar`, `Ring`, `Donut` (hand-written SVG, no chart library, as FRONTEND_UI decides) |
| `.dec` | Decision card on Today | `features/matches/DecisionCard.tsx` | Restyle (keep Edit and Skip, see section 5) |
| `.lg` | Company logo tile | none | **Monogram tile** (company initial on a tinted square). The design draws Databricks, Chime and Airbnb lookalike marks inline. Do not ship brand marks (section 5). |
| `.crumb` | Breadcrumb | partial | New `Breadcrumb` |
| `.empty` | Empty state with icon | `components/ui/States.tsx` | Restyle |
| `.modebtn` | Theme switch row | `ThemeToggle.tsx` | Rework (section 2) |
| `.key` | Model key cell | `ModelCell` in `RegisterNav.tsx` | Restyle |
| `.live` | Pulsing live dot | none | New. Static under reduced motion. |
| composer (`.compose`, `.qk`) | Ask box with suggested questions | `features/chat/*` | Restyle and embed on Today |

### 1.5 Mapping onto the app's styling

1. **`styles/tokens.css`** is rewritten with the new values under the same token names wherever a name exists (`--bg`, `--surface`, `--surface-2`, `--line`, `--text`, `--muted`, `--accent`, `--ok`, `--bad`, `--warn`, `--r-*`, `--shadow-*`, `--font-sans`). New tokens go beside them: `--window-bg`, `--window-line`, `--main-bg`, `--glass-blur`, `--grain`, `--accent-gradient`, `--primary-fill`, `--on-primary`. All of them sit in the existing three blocks: `:root`, `@media (prefers-color-scheme: dark) :root:not([data-theme="light"])` and `:root[data-theme="dark"]`.
   - The design's dark CSS uses a different switch mechanism: a hidden checkbox plus `:has()` on `.rs`. That is a design-tool device only. Do not port it.
   - The light accent changes from near-black to indigo `#3d3df2`. Links (`--info`) become indigo. The primary fill stays near-black, so `--accent` and `--primary-fill` must become two tokens (today `--accent` is the primary fill).
2. **`styles/global.css`** adds the background layer to `body`: gradient, grain and the drifting blobs. The blobs are a fixed, `aria-hidden` element rendered once in `layout.tsx`, with no animation under `prefers-reduced-motion`.
3. **The shell** (`layout.tsx`, `SiteHeader`, `RegisterNav`, `header.module.css`) becomes the window: `.shell` is the frosted window, the sidebar sits inside it, and `.sheet` is the main panel. The sticky sidebar and the phone top bar stay as they are, and the phone gets the bottom bar.
4. **Screens** keep their feature folders and data hooks. Only JSX structure and the `*.module.css` files change. New shared pieces go in `components/ui/` (the list in 1.4).
5. **`docs/FRONTEND_UI.md` section 5** (character, colour table, Inter and JetBrains Mono) is already stale against the current "Workspace" tokens. The last step of the work rewrites section 5 to this design system.

---

## 2. Dark mode: `data-theme` on `<html>`, stored, system default, no flash

This is **already built**, and it works as asked:

- `web/src/lib/themeScript.ts` holds `THEME_SCRIPT`. The script runs inline in `<head>` (`app/layout.tsx`) before first paint, reads `localStorage.theme`, and sets `document.documentElement.dataset.theme` to `light` or `dark`. With nothing stored, no attribute is set, and the CSS `prefers-color-scheme` block decides with no JavaScript. So there is no flash in either case. `<html suppressHydrationWarning>` covers the attribute React did not render.
- `web/src/lib/theme.ts` has `setTheme` (writes the attribute and storage, and listens for the `storage` event so other tabs follow) and the `useTheme()` hook.
- `tokens.css` defines each colour three times: `:root`, the dark media query guarded by `:root:not([data-theme="light"])`, and `:root[data-theme="dark"]`.
- `viewport.colorScheme = "light dark"` and `themeColor` give the browser chrome its colour.

What the redesign changes:

1. **Toggle UI.** The design shows a two-state switch ("Dark mode" / "Light mode") at the foot of the sidebar, and a round icon on the phone. Make `ThemeToggle` a React Aria `Switch`:
   - It reads the effective theme. With no stored choice, it reads `matchMedia('(prefers-color-scheme: dark)')`.
   - Flipping it stores `light` or `dark`.
   - Keep a small "Use system setting" reset on the Settings page so the system default stays reachable. A two-state switch alone cannot get back to "system".
   - `useTheme` gains a subscription to the media query so the switch follows a system change while no choice is stored.
2. **Tokens.** Put the new dark values ("black and silver") in both dark blocks. The blocks are duplicated by necessity: a media query cannot share a selector with an attribute. Keep them in sync with a unit test that parses `tokens.css` and compares the two dark blocks. `lib/theme.test.ts` exists and can hold it.
3. **`themeColor`** changes to the new page colours (`#e9ecfc` light, `#000000` dark).
4. Backdrop blur and grain cost paint time on low-end phones. Under `prefers-reduced-transparency` (and as a fallback where `backdrop-filter` is unsupported), panels use solid surfaces. This is a project rule ("slow screens are bugs").

---

## 3. Every design screen → route, components, data, gaps

Legend: **API** = yes means the data and actions exist in `backend/` and are in `web/src/lib/api/schema.d.ts`. The generated types match the backend's 108 routes exactly. **Derive** means computed in the browser from existing responses. `TODO(backend)` marks a gap.

### Group A. Today and the agent (canvas page "Today and the agent")

| Screen | Route | Components (existing → new) | Data and actions | API |
|---|---|---|---|---|
| `Main.dc.html` Today · Home | `/app/today` (Decisions tab is the default) | `TodayView` → new home layout: greeting, **Fit across today's five** (segment bar per match), **Screened out** donut with the four reasons, **Needs you** decision cards with Approve, suggested questions, Ask composer | `GET /v1/matches` (evidence[] with `requirement.importance` and `verdict`), `GET /v1/approvals?status=pending`, `GET /v1/briefs/{id}`, `POST /v1/approvals/{id}/approve` (`payload_hash`), chat session plus message | Fit: **derive** "met / required" from `evidence[]` where importance = required (no count field). Screened-out counts: **derive** by grouping `GET /v1/decisions?outcome=withheld,filtered&from=&to=` (pages up to 1,000 rows). `TODO(backend)`: a counts-by-reason endpoint (or counts on `run`), so the home page does not page the whole ledger to draw one donut. Suggested questions: built from today's data in the browser, with no model call. |
| `02-today-matches` | `/app/today?view=matches` | `MatchCard` → card with rank, company, location, Remote pill or "Remote: not stated", "No evidence" gap line, "Verified open · Source", "N of M required met", Tailor resume, Ask; side panel "Today at a glance" | `GET /v1/matches` (`unverified[]`, `job.source`, `job.last_verified_at`, evidence), `GET /v1/briefs` (brief status) | yes (counts derived as above) |
| `03-today-why-not` | `/app/today?view=why-not` | `WhyNotList` → reason group chips with counts, a filtered list, "Not met: …" and "N with no evidence" per row, pager | `GET /v1/decisions?outcome=withheld,filtered` (`reason_codes`, `gaps[]`) | yes, grouping done in the browser. The design shows four fixed groups. Render whatever reason codes occur (`hard_constraint`, `citation_unresolved`, `injection_suspected`… too). |
| `29-ask-the-agent` | `/app/agent` | `AgentScreen` and `chat-module` → message with citation chips (Decision N, Record N), a Sources row, scope chips "Your record / Today's verified jobs", composer | `POST /v1/chat/sessions`, `POST …/messages`, SSE `…/stream`, `GET /v1/chat/sessions` | yes |

### Group B. First run and onboarding

| Screen | Route | Components | Data and actions | API |
|---|---|---|---|---|
| `00-onboarding-01-today-first-open` | `/app/today` (no resume yet) | `GetStarted` → "Get started" panel with a 1/2 ring, 7-step stepper, model-key row (Done) and resume row, then empty Decisions, Matches and Why-not tabs | `GET /v1/local/status`, `GET /v1/me/record` (documents), `GET /v1/matches` | yes |
| `00-onboarding-02-consent` | `/onboarding?step=consent` | `AiConsentSheet` / consent step → "Agreed" state with date, withdraw link | `GET /v1/me` → `consents[ai_processing].granted_at`, `PATCH /v1/me` | yes |
| `28-onboarding` (Done state) | same, alternative layout of the agreed state | same | same | yes. It duplicates `00-onboarding-02`; the owner picks one (section 7). |
| `00-onboarding-03-resume-read` | `/onboarding?step=upload&doc=` | `UploadStep` → file row, "Facts found / To review" numerals, one-cell-per-fact meter | `POST /v1/me/documents`, `GET /v1/me/documents/{id}` → `facts{kept, unverified, to_review}` | yes |
| `00-onboarding-04-facts` | `/onboarding?step=facts` | `FactReview` → tabs by kind with counts, row with kind, "Needs you", "From your resume · L5", Confirm/Fix/Reject/Undo, progress meter, "What we read" donut by kind, Confirm all remaining | `GET /v1/me/facts`, `POST /v1/me/facts/review`, document `lines[]` for the line number | yes. The line number comes from the fact's `provenance` plus the document lines. |
| `00-onboarding-05-constraints` | `/onboarding?step=constraints` | `ConstraintCards` → "N of 7 enforced", a card per kind with "Read it back" and confirmation | `GET/POST/PATCH /v1/me/constraints` | yes |
| `00-onboarding-06-preferences` | `/onboarding?step=preferences` | `PreferenceInput` → "Constraints hide / Preferences rank" explainer, add-with-weight form, saved list | `GET/POST/PATCH/DELETE /v1/me/preferences` (weight −3..3) | yes. The design's weight labels must map onto −3..3. |
| `00-onboarding-07-first-matches-step` | `/onboarding?step=matches` | `MatchesStep` → brief time, time zone, "Confirm and look for my first matches" | `PATCH /v1/me` (timezone), first match run trigger as today | yes |
| `27-setup-model-key` | `/setup` | `SetupForm` → provider and key state ("Set in .env"), provider choice, key field, Save, Skip | `GET /v1/local/status` (`key_set`, `key_last4`, `source`), `PUT/DELETE /v1/settings/model-key` | yes |

### Group C. Matches and jobs

| Screen | Route | Components | Data and actions | API |
|---|---|---|---|---|
| `04-match-detail` (+ `30-dark-match`) | `/app/matches/[id]` | `MatchDetail`, `EvidenceTable`, `TextPane`, `ConstraintChecks`, `DismissDialog` → **tabs: Overview (6/9) · Evidence (9) · Job text · Constraints (0/1)**. Overview has the 9-segment requirement strip and the posting-facts list. Evidence is a list plus the selected requirement's quote. Job text is the posting next to the resume, highlighted. | `GET /v1/matches/{id}` (evidence, description, `constraint_checks`), resume text, `POST /v1/matches/{id}/feedback`, `POST /v1/campaigns` (Start campaign) | yes, except **Undo after Dismiss**: `TODO(backend)` — `FeedbackBody.kind` is only `save | unsave | dismiss`, so there is no un-dismiss. |
| `05-tailor-resume` | `/app/matches/[id]/tailor` | `TailorView`, `EditCard` → counts row (proposed, undecided, approved, discarded), an edit card per section with numbered lines and "Supported by your record: fact N", Approve/Reject, Export PDF/DOCX, the Application packet block | `GET/POST /v1/tailored-resumes`, `…/decisions`, `…/file`, `POST /v1/applications/packets` | yes |
| `06-jobs-search` | `/jobs` | `JobsView`, `SearchForm`, `JobList`, `JobCard`, `LoadMore` → stats line (open jobs in index, shown), filters (Country, Remote, **Source with counts**, **Companies in these 20**) | `GET /v1/jobs` (q, country, city, remote, mode, cursor), `GET /v1/stats` | Search, country and remote: yes. Company and source counts: **derive** from the loaded rows (they are labelled "in these 20", which is honest). **Filtering by source**: `TODO(backend)` — `/v1/jobs` has no `source`/`ats` parameter. |
| `07-job-detail` | `/jobs/[id]` | `JobDetail`, `RequirementList` → tabs, requirement strip (required and preferred), posting facts, numbered required items, description split by section with a previous/next pager | `GET /v1/jobs/{id}` (requirements with `importance`, `span`) | yes. Splitting the description into sections is a client parse of the description text. |

### Group D. Applications and campaigns

All campaign screens share the header: crumb, title, "Review and approve", Pause/Resume, Cancel…; facts row with Stage, "Drawn by Writer", "Checked by Guardian N of 6", "Your approval", "Cost so far USD x of USD y budget"; tabs **Timeline · Packet · Dossier · Crew · Prep · Follow-ups**. In the app this is `CampaignHeader` + `CampaignView` + `features/campaigns/tabs/*`, already split the same way.

| Screen | Route | Components | Data and actions | API |
|---|---|---|---|---|
| `08-applications-board` | `/app/campaigns` | `Board`, `CampaignCard`, `ApplicationsSection` → three stat tiles (Needs you, Open campaigns, Applications recorded), Board/List toggle, Show closed, stage columns, list table, recorded applications | `GET /v1/campaigns?include_closed=`, `GET /v1/applications` | yes. The **List view is new UI**: same data, shown as a table. |
| `09-campaign-packet-approval` | `/app/campaigns/[id]` (Packet tab) | `PacketTab`, `ApprovalPanel` → "7 items: 2 drafted, 5 you answer", drafted answers with "Drafted by the Writer", the "You answer this" list | `GET /v1/campaigns/{id}` (`packet`), `GET /v1/applications/packets/{id}` (`answers[].status = drafted | candidate_must_answer`), `GET /v1/approvals/{id}` (`checks[]`, `payload_hash`), approve/reject | yes |
| `10-campaign-timeline` | Timeline tab | `TimelineTab` → "6 steps by 5 agents", agent filter chips with counts, time-stamped events, "Open this step in the recorder" | `GET /v1/control/recorder?campaign_id=` (`seq, created_at, agent_role, summary`), campaign `steps[]` | yes (no separate events endpoint is needed) |
| `11-campaign-dossier` | Dossier tab | `DossierTab` → topic filter, numbered claims with quote and source and fetch time, "Not found on the company's pages: Size, Funding", Researcher card | campaign `dossier{claims[{topic, text, sources[{url, quote, retrieved_at}]}], missing_topics}` | yes |
| `12-campaign-crew` | Crew tab | `CrewTab`, `CrewPlate` → four agent rows (Researcher, Analyst, Writer, Operator) with role line, status, latest line, link | campaign `steps[{agent_role, status, due_at, text}]` | yes. The role descriptions are fixed copy. |
| `13-campaign-packet-blocked` | Packet tab, blocked state | `PacketTab` → banner "The Guardian did not release this packet", "5 of 6 checks passed", "1 drafted sentence was removed…", inline cancel confirmation | approval `checks[{check, passed, reason}]`, packet `removed_sentences`, `action.status` | yes |
| `14-campaign-prep` | Prep tab | `PrepTab` → empty state "No interview recorded yet" | campaign `prep` (untyped dict) | yes. `prep` has no typed schema (`dict`), so the filled state cannot be designed against types. `TODO(backend)`: give `prep` a `response_model`. |
| `15-campaign-follow-ups` | Follow-ups tab | `FollowUpsTab`, `UndoCountdown` → address and quiet-days form, "How it runs" three-step strip | `PATCH /v1/campaigns/{id}` (`follow_up_email`, `follow_up_after_days`), campaign `follow_ups[]` | yes |

### Group E. Record, agents and control

| Screen | Route | Components | Data and actions | API |
|---|---|---|---|---|
| `16-your-record` | `/app/record` | `RecordPage`, `ConfirmedFacts`, `ConstraintCards`, `ChangeLog`, `StatementEditor` → stat tiles (confirmed facts by kind, waiting, resumes read, "Constraints set 1 of 7"), tabs, "Record N" numbered facts, add-a-fact form, skills grid, constraints, change log | `GET /v1/me/record`, `POST /v1/me/facts`, constraints and preferences routes, `GET /v1/me/events` | yes. "Record N" is a display number: a stable ordinal is needed so chat citations ("Record 5") match. Check that the chat's `alias` and the record page number the same way. |
| `17-agent-runs` | `/control/runs` | `RunsView` → status summary (Succeeded, Running, **Waiting for you**, Failed) with a bar, "N blocked action" callout, "Waiting for you" list with Review, runs table (Started, Campaign, Agent, Status, Blocked, Cost, Time) | `GET /v1/control/runs` (`status, blocked, cost_usd, duration_ms`), `GET /v1/approvals?status=pending`, SSE `/v1/control/stream` | Mostly yes. **"Waiting for you" is not a run status** (the enum is running, succeeded, failed, cancelled). **Derive** it as a running Operator run whose campaign has a pending approval. `TODO(backend)` (optional): add `waiting_for_approval` to the run summary so the count needs no join. |
| `18-flight-recorder-list` | `/control/recorder` | `RecorderView` (list mode) → "When each run started" dot timeline, runs list grouped by day | `GET /v1/control/runs` | yes (dot chart from `started_at`) |
| `19-flight-recorder-run` | `/control/recorder?run_id=` | `RecorderView` → stat row (steps, outside actions, blocked, model cost), step list, step pager, step detail (proposed time, kind, cost, models, outcome) | `GET /v1/control/recorder?run_id=`, `GET /v1/control/recorder/{entry_id}` | yes. There is no per-step duration; the design does not ask for one. |
| `23-costs` | `/control/costs` | `CostsView` → total card (USD, calls, average latency, tokens in/out bar, model chips), "Where the cost goes" stacked bar by task, by-task table with model filter tabs | `GET /v1/control/costs?group_by=task|month` (`calls, cost_usd, input_tokens, output_tokens, avg_latency_ms, models[]`), `GET /v1/control/costs/campaigns` | yes. **The model filter tabs** ("gpt-6.2-sol 4") count tasks that use a model, which works. Cost **split by model** does not exist (`models[]` is names only), so the tabs must filter rows, never re-total cost by model. `TODO(backend)` only if a per-model cost is wanted. |
| `24-evals` | `/control/evals` | `EvalsView` → notice, "Gold sets" chart area (empty: "Not measured yet"), suites table, wind-tunnel personas table | `GET /v1/control/evals` | yes for the empty state and the latest result per suite. **A chart over time needs history**: `TODO(backend)` — there is no eval series endpoint, only the latest result per suite. |

### Group F. Hiring desk

| Screen | Route | Components | Data and actions | API |
|---|---|---|---|---|
| `20-hiring-roles` | `/hire/roles` (no organization yet) | `HiringShell`, `CreateOrganization`, `RolesList` → Roles/Answers/Team tabs, create-organization form with time zone, a "Created" card, the answer-deadline strip (day 0 to business day 5) | `POST /v1/orgs`, `GET /v1/roles?org_id=`, `/v1/me` organizations | yes |
| `21-hiring-answers` | `/hire/answers` (not set up) | `Answers` empty state → "Set up your hiring desk" | `GET /v1/orgs/{id}/answer-clock` | yes |
| `22-hiring-team` | `/hire/team` (not set up) | `Team` empty state | `GET /v1/orgs/{id}`, members routes | yes |
| (no design) | `/hire/roles/new`, `/hire/roles/[id]`, `/hire/shortlist/[roleId]` | `RoleIntake`, `RequirementsEditor`, `PreviewPanel`, `Shortlist` | as today | No screen was drawn. Apply the system; flagged in section 7. |

### Group G. Settings and trust

| Screen | Route | Components | Data and actions | API |
|---|---|---|---|---|
| `26-settings` | `/app/settings?section=` | `SettingsHeader`, `PrivacySection`, `BriefSettings`, `IntroductionsSettings`, `AutonomySection`, `ExportCard`, `DeleteAccount` → numbered section index (01 AI processing, 02 Morning brief, 03 Introductions, 04 Autonomy, 05 Export, 06 Delete), one section at a time with a "Section N of 6" pager | `PATCH /v1/me` (consents, timezone, brief), `GET/PUT /v1/autonomy` (levels, `undo_window_minutes`, `campaign_budget_default_usd`), `POST /v1/privacy/exports`, `GET /v1/privacy/requests/{id}`, `POST /v1/privacy/deletion` | yes. The design's delete dialog is a plain confirmation. The API requires a fresh **emailed 6-digit code** (`DeleteAccount.tsx` already does this), so the design must keep the code step. In local mode with no mail host, check how deletion is confirmed before building. Add the "Use system theme" reset here (section 2). |
| `25-trust` | `/trust` | `TrustView` → "Where data goes" summary tiles, a card per provider with purposes (task codes), data classes with sensitivity labels, provider terms ("as read on", training, abuse-monitoring logs 30 days, zero data retention) | `GET /v1/privacy/subprocessors` (`name, kind, purpose, receives, tasks`), `outside_copies_statement`; provider terms from `/v1/me` consents `provider_terms{name, data_classes, retention_note}` | Partly. Purposes, tasks and data sent: yes. **The structured provider terms** (training: yes/no, log retention: 30 days, ZDR: needs approval, "as read on" date) are richer than `retention_note` (one string). `TODO(backend)`: structured provider terms with a read-on date on the subprocessors response. `/trust` is public, and `provider_terms` sits on `/v1/me`, which needs a session. |

### Group H. Dark theme and phone

| Screen | Route | Notes | API |
|---|---|---|---|
| `30-dark-today` | `/app/today` in dark | Same as `Main`; proves the tokens | as Main |
| `30-dark-match` | `/app/matches/[id]` in dark | A variant of `04` with a slightly different Overview ("Required met · Met 6 / Partly met 2 / No evidence 1" chips; "Constraints verified 0 of 1"). Pick one Overview layout (section 7). | as 04 |
| `30-phone-today` | `/app/today` below 640px | Top bar (brand and mode icon), one frosted sheet, the same panels stacked, **bottom bar: Today · Applications · Jobs · Record** | as Main |
| `30-phone-match` | `/app/matches/[id]` below 640px | Tabs become a scrolling segmented control; requirement rows tap open to evidence; job text below | as 04 |

### Routes with no design screen

`/` (public home), `/sign-in`, `/unsubscribe`, `/local-session`, `/app/settings/deleted`, `not-found`, `error`, `global-error`, `/hire/roles/new`, `/hire/roles/[id]`, `/hire/shortlist/[roleId]`, and the filled states of Answers and Team. They get the new tokens and shell for free. A short design pass is needed only for the three hiring screens with real content.

### Full TODO(backend) list

1. **Screened-out counts by reason**: Today home draws a donut of reasons. Today that means paging `/v1/decisions` (up to 1,000 rows) in the browser. Add counts per reason code to `run` on `GET /v1/matches`, or a counts endpoint.
2. **Un-dismiss a match**: the design offers Undo after Dismiss. `FeedbackBody.kind` has no `undismiss`.
3. **Filter jobs by source**: the Jobs filters include Source. `GET /v1/jobs` has no `source`/`ats` parameter.
4. **Typed interview prep**: `prep` on the campaign detail is an untyped `dict`, so the filled Prep tab cannot be built against types. Add a `response_model`.
5. **"Waiting for you" on runs** (optional): the runs summary counts runs waiting for approval. Run status has no such value; the browser joins approvals. Add a flag to the run summary.
6. **Eval history**: a scores-over-time chart needs a series of results per suite. Only the latest result per suite exists.
7. **Structured provider terms on the public Trust page**: the design shows training, log retention, ZDR and an "as read on" date per provider. The API has one `retention_note` string, and only on the signed-in `/v1/me`.
8. **Cost by model** (only if wanted): the cost tabs per model can filter task rows. Re-totalling cost by model needs a per-model split, which the ledger response does not return.

Also noted, not backend: global **Search ⌘K** has no search endpoint across record, campaigns and jobs (section 6).

---

## 4. Order of work

Each step is one pull-sized piece. It ends with `pnpm typecheck`, `pnpm lint`, the touched unit tests, and a Playwright screenshot of the touched routes in light and dark set next to the matching PNG in `design/openelip-handoff/screenshots/`.

1. **Foundation** (lands first; everything else depends on it)
   1. `tokens.css` rewritten (light plus both dark blocks), with the dark-block sync test.
   2. Instrument Sans via `next/font/google`; `NOTICE` line.
   3. Background layer (gradient, blobs, grain in `public/grain.png`), the frosted window and main panel in `global.css` and the shell. Reduced-motion and reduced-transparency fallbacks.
   4. Sidebar restyle, theme switch (section 2), model key cell, live dot. Phone top bar and bottom bar.
   5. Shared components: `Panel`, `StatTile`, `SegTabs`, `Stepper`, `Breadcrumb`, `SegmentBar`, `Ring`, `Donut`, `Monogram`. Restyled `Button`, `Pill`, `CitationChip`, `States`, `ledger`.
   6. Check: every existing route still renders (axe and the e2e suite once), and the look changes everywhere with no screen work yet.
2. **Today and the agent**: `Main` home (fit bars, why-not donut, Needs you, composer), Matches tab, Why-not tab, `/app/agent`.
3. **Onboarding**: Get started card, consent, upload, facts, constraints, preferences, first matches, `/setup`.
4. **Matches and jobs**: match detail with the four tabs, tailor, jobs search, job detail.
5. **Applications and campaigns**: board (with the new List view), campaign header, then the six tabs (Packet with its blocked state, Timeline, Dossier, Crew, Prep, Follow-ups).
6. **Record, agents and control**: record, agent runs, recorder list and run, costs, evals.
7. **Hiring**: roles (setup and list), answers, team; then a design pass for intake and shortlist.
8. **Settings and trust**: settings as numbered sections, trust.
9. **Phone layout pass**: the two phone screens exactly, then every other route checked at 390px (no horizontal scroll; tables in `overflow-x: auto` boxes; tabs scroll).
10. **Docs**: rewrite `docs/FRONTEND_UI.md` section 5 (design system) and 2.3 (navigation, phone bar) to match.

### Risks

- **Charts that need data we do not have.** The Screened-out donut needs counts by reason (TODO 1; browser grouping works meanwhile but is heavy). The evals chart needs history (TODO 6; ship only the "Not measured yet" state). "Fit across today's five" is derived from evidence verdicts; it must count only `importance = required` and say "not yet shown in your record", never "missing", as the design does. Cost-by-model must not be faked (TODO 8).
- **Long pages that must be split.** The design already splits match detail into Overview, Evidence, Job text and Constraints, and splits settings into six sections with a pager, record into tabs, and campaign into six tabs. Keep each tab URL-addressable (`?tab=`, `?section=`, `?req=`) as FRONTEND_UI 2.2 requires, so email links and the back button work. Today home stacks four panels plus a composer; on the phone this is long, so keep the order "Needs you" first (see section 5).
- **Behaviour the design shows that the product does not do.**
  - Global Search ⌘K (nothing to search across).
  - Undo after Dismiss (TODO 2).
  - Source filter on jobs (TODO 3).
  - A "List" view of the board (new, but the data exists).
  - Company logos (there is no logo source).
  - The "Waiting for you" run status (derived).
  - A "Blocked" approval state (it is `action.status`, not an approval status).
- **Visual cost.** Two stacked `backdrop-filter` layers, three grain overlays with blend modes, and full-viewport blobs animated forever are expensive on phones and on long scrolling tables. Measure with a Lighthouse or Performance trace on `/app/today` and `/control/runs` before and after. Fall back to solid surfaces if scrolling drops frames.
- **Contrast.** The muted `#5b6275` on translucent white over a coloured gradient varies with what is behind it. Check 4.5:1 on the darkest point of the gradient (bottom-left blob), not on white. Dark `#9d9da5` on near-black is fine.
- **Two dark mechanisms.** The design's checkbox and `:has()` switch must not be copied; only `data-theme` is used.

---

## 5. Where the design contradicts product rules in `docs/`

| # | What the design shows | Rule | Resolution proposed |
|---|---|---|---|
| 1 | **Approve on Today** (`Main`, `30-dark-today`, `30-phone-today`): a one-button "Approve" on a card whose text is cut to "Application packet is ready for rev…", with no packet content, no Edit and no Skip. | FRONTEND_UI 4.1: approval cards offer Approve packet, Edit and Skip; "Approve sends the `payload_hash` of what the card displayed, so the server can refuse an approval of content the candidate did not see". PRODUCT.md:24: nothing leaves until the owner approves it. | Keep one-tap approval only if the card shows the packet summary it hashes. Otherwise make the button "Review packet" (it opens the Packet tab) and approve there. Add Skip. The receipt reads "Approved. Your submit kit is ready." |
| 2 | **"What was done" is missing from Today**. Home shows fit and screened-out charts but no activity since the last brief. | FRONTEND_UI 1 ("Nothing happens silently"), 3.3 Today: decisions, introductions, **what was done**, matches. BRF-02. | Add a "What was done" panel (`brief.done_since_last_brief[]`) under Needs you, and keep introductions in Needs you. |
| 3 | **Looping motion**: background blobs drift and rise forever (16–34s, `infinite`), and the live dot pulses forever. | FRONTEND_UI 5.5: "nothing loops or pulses … the live dot is static"; principle "no motion that loops". | Either the owner accepts a rule change in FRONTEND_UI 5.5 for the ambient background, or the blobs stay still (the gradient and grain alone keep the look) and the live dot is static. Under reduced motion everything stops (the design already does this). |
| 4 | **Brand-like company logos** (Databricks, Chime and Airbnb marks drawn inline). | No logo source in the API. Not affiliated with these companies. OVERVIEW.md:104 says mock or illustrative data is labelled. | Use a monogram tile built from `company_name`. |
| 5 | **Follow-ups "How it runs"** strip: address, then quiet days, then "the agents draft a follow-up … at most two are sent". The approval and the undo window are not drawn. | PRODUCT.md:24, FRONTEND_UI 3.7 Follow-ups and 4.5: nothing is sent without approval, and approved follow-ups wait in the undo window. GRD-01: follow-ups are ask-first or never. Owner decision G1 (send at all, or draft-only). | Add "You approve" and "Undo for N minutes" steps to the strip, and word it per G1. |
| 6 | **Delete account** as a plain confirm dialog. | API and `DeleteAccount.tsx` require a fresh emailed 6-digit code (TRU-02). | Keep the code step in the restyled dialog. |
| 7 | **Why-not shows four fixed groups** (`Main`, `03`). | MAT-06 and FRONTEND_UI 6.2: every withheld or filtered reason is listed (filtered by your constraints, citation did not resolve, injection suspected…). | Render the groups that occur, with the design's four as the common case. |
| 8 | **Phone bottom bar Today · Applications · Jobs · Record** and no Ask, Twin or Settings. | FRONTEND_UI 2.3: five items (Today, Campaigns, Record, Twin, Settings) plus a floating Ask button. That text predates the current nav: Twin is not built (`twin/routes.py` is empty), and the app already says Applications. | Follow the design, and keep Settings and the rest reachable from a "More" item or the top bar. Update FRONTEND_UI 2.3. |
| 9 | **Evals "Gold sets" chart** placeholder. | FRONTEND_UI principle "numbers come from records"; README: no model accuracy is measured. | Fine as long as it stays "Not measured yet" until real runs exist. Never draw example bars. |

Checked and **not** a contradiction:
- The packet screens say "OpenElip never answers pay, notice, start date or work authorisation" and leave those to the candidate (`answers[].status = candidate_must_answer`).
- Settings says "The system never submits an application", "Follow-ups … never sent without your approval", and "No agent shares your profile". These match PRODUCT.md, AI_SYSTEM.md N9 and GRD-01.
- Costs say "Measured operational data from the cost ledger", which matches FRONTEND_UI:759.
- The dossier keeps only word-for-word quotes from the company's own pages and lists "Not found" topics.
- "Pay: Not stated in the posting" and "Remote: Not stated" follow the unknown rules.

---

## 6. New things the design implies

- **Search ⌘K** in the sidebar. There is nothing behind it. Options are listed in section 7.
- **Board List view**: a table of the same campaigns.
- **Suggested questions** on Today: built from the day's data (top match, a gap, the screened-out count), with no model call.
- **Greeting** ("Good evening."), from the person's time zone.
- **Theme switch** instead of the three-item menu.

---

## 7. Decisions for the owner

1. **Looping background motion**: allow ambient drift (and change FRONTEND_UI 5.5), or keep it still. My recommendation is still: same look, less paint, and no rule change.
2. **Approve on Today**: one tap with the packet summary shown on the card, or "Review packet" that opens the packet. My recommendation is "Review packet" plus Skip.
3. **Search ⌘K**: drop it for now, make it a quick-jump to pages and today's matches (browser only), or build real search (needs a backend endpoint). My recommendation is a quick-jump.
4. **Match Overview**: the `04` layout (big "6 of 9" with a segment strip) or the `30-dark-match` layout (Met, Partly met and No evidence counts). They differ; pick one for both themes.
5. **Consent agreed state**: `00-onboarding-02` or `28-onboarding`. They are near duplicates.
6. **Mono font**: keep Geist Mono for ids and figures, or use the design's system monospace.
7. **Hiring intake and shortlist**: draw them, or apply the system without a design.
