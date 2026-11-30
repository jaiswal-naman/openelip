# Prompt for the coding agent: implement the Scoutwell redesign end to end

Copy everything below the line into your coding agent, together with the `scoutwell-handoff` folder (put it in the repo, e.g. at `design/scoutwell-handoff/`, or attach it).

---

You are implementing a full UI redesign of **Scoutwell**, our open-source job-search agent app. The design is final and approved. Your job is to rebuild the real app's UI to match it, screen by screen, wired to the app's existing data and actions. Do not invent product behaviour; where the design shows something the backend does not support yet, build the UI and leave a clear `TODO(backend)` note.

## 0. Before you write code
1. Explore this repository: framework, router, styling approach (CSS modules / Tailwind / CSS-in-JS), component library if any, data-fetching layer, existing pages and their routes. Write a short plan mapping every design screen to an existing route/component (or a new one), and list the backend data each screen needs. Show me the plan before large changes.
2. Read the handoff in `design/scoutwell-handoff/`:
   - `screenshots/light/*.jpg` and `screenshots/dark/*.jpg` — the target look of all 40 screens, rendered at 1440 wide (phone screens 390×844). **These are the source of truth for appearance.**
   - `screens/*.html` — the design source for each screen (markup, exact copy, states, interactions in a small `class Component` per screen). Read these for structure, copy, spacing and behaviour. They use a design-tool template syntax (`{{ value }}`, `<sc-if>`, `<sc-for>`, `onClick="{{ fn }}"`); translate it to our framework, don't copy it literally.
   - `styles/scoutwell.css` — the shared design system (tokens, components, dark theme). Port it into our styling system; keep values exact.
   - `canvas.json` — the list of screens, their titles and grouping.
3. Do not copy the hand-drawn company marks as official logos; use our existing logo source or a lettermark fallback (see §3).

## 1. Visual language (match exactly)
- **Font:** Instrument Sans (400/500/600/700), fallback `-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`. Base 14px / 1.4. Headings: eyebrow 12.5px caps letter-spacing .06em muted; page title 34–40px weight 500, letter-spacing −0.03em.
- **Light colours:** ink `#0b1020`, ink-2 `#1c2233`, muted `#5b6275`, accent `#3d3df2` (hover `#2f2fd9`), red `#e5383b` / text `#c7282b` / wash `rgba(229,56,59,.09)`, green `#12a05c` / text `#0b7a45` / wash `rgba(18,160,92,.10)`, hairline `rgba(11,16,32,.06–.08)`.
- **Page shell (every desktop screen):** a full-bleed background (soft gradient `#e2e7fc → #edf0fc → #fafbff` with slowly drifting radial glows and a fine grain texture `grain.png` tiled at 128px), then a **frosted, grainy window** (radius 28px, `rgba(244,246,255,.36)`, `backdrop-filter: blur(42px) saturate(135%)`, border `rgba(255,255,255,.45)`, grain overlay) containing the **sidebar** (~228px) and the **main panel** (radius 20px, `rgba(255,255,255,.74)`, blur 18px). Content sits in a centred column (max ~820px on Home, ~1040px elsewhere).
- **Components:** light hairline panels (`.pn`, radius 20–22px, `rgba(255,255,255,.72)`, 1px hairline, no heavy shadows); stat tiles; slim pill buttons (`.pillbtn`, 32–38px tall, fully rounded, ink background; `.ghost` and `.agent` variants); pill tabs/segmented control (`.seg`); status tags (`.tag` neutral, `.g` green, `.r` red, `.i` accent); round brand badges (`.lg`, 30px white circle with the company mark); citation chips (`.cite`); prompt box (`.compose`); question chips (`.qk`); step indicator (`ol.steps`); timeline (`.timeline/.tl`); tables (`.tbl` inside a scrolling `.tblwrap`).
- **Charts are real SVG, driven by real data only:** segmented meters (one segment per requirement, filled = met), donuts (screened-out groups), progress rings, stacked share bars, small bar charts, swimlane timeline. Never plot numbers we don't have.
- **Motion:** content rises in once on load (opacity/translateY 10px, 620ms, `cubic-bezier(.23,1,.32,1)`, staggered ~50ms); hover lifts of 1–2px; all motion disabled under `prefers-reduced-motion`.

## 2. Dark mode (required, user-switchable)
- A **mode switch on every screen**: "Dark mode / Light mode" toggle at the bottom of the sidebar (moon/sun icon + small switch); on phone screens a moon/sun icon button in the header. Persist the choice (localStorage + respect `prefers-color-scheme` on first visit) and apply it app-wide, not per page. Implement with a `data-theme` attribute on `<html>` and CSS variables, not the checkbox trick used in the design files.
- **Dark is black and silver, no blue.** Background pure black with soft silver-grey radial gradients (`rgba(196,198,206,.17)` bottom-left, `rgba(150,152,160,.11)` top-right) over `#0b0b0c → #000 → #101012`, grain in `screen` blend. Window `rgba(22,22,24,.55)`, main `rgba(12,12,13,.72)`, panels `rgba(255,255,255,.045)` with `rgba(255,255,255,.08)` borders. Text `#ececee`, muted `#9d9da5`. Primary buttons are silver/white (`#f2f2f4`) with black text. Chart fills are silver gradients (`#f4f4f6 → #9a9aa2`); "not scored"/inactive is graphite `#55555c`. Only status colours stay, muted: red `#fca5a5` on `rgba(248,113,113,.14)`, green `#6ee7b7` on `rgba(52,211,153,.12)`. **No blue or indigo anywhere in dark mode.** Text contrast ≥ 4.5:1.
- The full set of dark overrides is the `DARK` block in `styles/scoutwell.css` plus per-screen dark rules in each `screens/*.html` helmet `<style>`. Compare against `screenshots/dark/`.

## 3. Layout rules
- **No long scrolling pages.** Every desktop screen fits in roughly 900–1050px at 1440×900. Long content is split with tabs or a section switcher (one section visible at a time), side-by-side columns, card grids, horizontal card rows, pagination, tables that scroll inside their panel with a sticky header, and "show more" expanders. Keep every piece of content reachable.
- Responsive: at phone width the sidebar becomes the phone layout (header + bottom tab bar: Today, Applications, Jobs, Record), grids collapse to one column, tables scroll horizontally inside their card. Use the two phone screens as the reference.
- Company marks: use our logo source if we have one; otherwise a round badge with the company's initial. Badge is always a 30px white circle with a hairline border.

## 4. Screens to implement (file → route; confirm routes in your plan)
Today and the agent: `Main` (Home: greeting, fit-per-role segmented meters, screened-out donut, Needs-you approvals, suggested questions, agent prompt box at the bottom), `02-today-matches` (2-column match cards with fit ring), `03-today-why-not` (donut filter + paginated reasons list), `29-ask-the-agent` (chat with citation chips, prompt box).
Onboarding: `00-onboarding-01…07` (Get started, AI consent, Resume read, Check facts, Hard constraints, Preferences, First matches), `27-setup-model-key`, `28-onboarding` (consent done). Shared 7-step indicator; done steps are links back.
Matches and jobs: `04-match-detail` (tabs Overview · Evidence · Job text · Constraints; per-requirement meter), `05-tailor-resume`, `06-jobs-search` (filters side column, results grid, pagination), `07-job-detail` (tabs Requirements · Description · Facts).
Applications and campaigns: `08-applications-board` (kanban/list), campaign screens `09` packet approval, `10` timeline, `11` dossier, `12` crew, `13` packet blocked by the Guardian, `14` interview prep, `15` follow-ups — all share one campaign header (badge, role, status strip with checks meter and budget bar) and a tab strip.
Record, agents and control: `16-your-record` (tabs Facts · Constraints · Preferences · Documents · Change log), `17-agent-runs`, `18-flight-recorder-list`, `19-flight-recorder-run`, `23-costs`, `24-evals`.
Hiring: `20-hiring-roles`, `21-hiring-answers`, `22-hiring-team` (shared Roles/Answers/Team sub-nav).
Settings and trust: `26-settings` (section list left, one card right: AI processing, Morning brief, Introductions, Autonomy, Export, Delete; `#s-delete` deep link), `25-trust` (data-flow diagram, provider tabs).
Theme references: `30-dark-today`, `30-dark-match`, `30-phone-today`, `30-phone-match` (not separate routes; they show dark mode and the phone layout of Home and Match).

## 5. How to work
1. Build the foundation first: design tokens (light + dark CSS variables), fonts, the page shell (background, frosted window, sidebar with real nav links and the mode switch), and the shared components from §1 as reusable components. Show me Home in both modes before continuing.
2. Then implement screens group by group in the order above, wiring each to real data and existing actions (approve packet, confirm/fix/reject facts, filters, tabs, pagination, settings switches, etc.). Keep exact copy from the design files unless it conflicts with real data.
3. After each group, run the app and take screenshots at 1440×900 in light and dark (and 390×844 for the phone layout), and compare them side by side with `screenshots/`. Fix differences in spacing, type, colour and alignment before moving on. Check no page scrolls horizontally and no desktop screen grows past ~1050px.
4. Accessibility: real `<button>`/`<a>`/`<label>`; `aria-current` on active nav/tab/step; `aria-label` on icon-only buttons; charts get `role="img"` + `aria-label` with the numbers; keyboard focus rings visible in both modes; contrast ≥ 4.5:1.
5. Keep commits small (one foundation commit, then roughly one per screen group), with a short description and before/after screenshots in the PR.

## 6. Done means
- All 36 routed screens match `screenshots/light` and `screenshots/dark` closely at 1440 wide, and the phone layout matches the two phone screenshots.
- The mode switch works everywhere and persists; dark mode has no blue.
- No long-scroll pages; no horizontal overflow; no console errors.
- All interactions in the design work against real data, or are marked `TODO(backend)` with a list of those TODOs in the final summary.
