# Implementation brief from the owner (29 Nov 2026)

The design is final and approved. Rebuild the real app's UI to match it, screen by screen, wired to the app's existing data and
actions. Do not invent product behaviour; where the design shows something the backend does not support yet, build the UI and
leave a clear `TODO(backend)` note. DECISIONS.md overrides the design where they differ.

## Sources of truth
- `scoutwell-handoff/screenshots/light/*.png` and `screenshots/dark/*.png`: the target look of all 40 screens at 1440 wide
  (phones 390x844). **The source of truth for appearance.**
- `scoutwell-handoff/screens/*.dc.html`: structure, exact copy, states, interactions (a design-tool template syntax: `{{ }}`,
  `<sc-if>`, `<sc-for>`, `onClick="{{ fn }}"`, a `class Component` per screen). Translate, never copy literally.
- `scoutwell-handoff/styles/scoutwell.css`: the shared design system (tokens, components, dark theme). Port it; keep values exact.
- `scoutwell-handoff/canvas.json`: the screen list and grouping. `REDESIGN_PLAN.md`: the screen → route map and backend gaps.

## Visual language (match exactly)
- Font Instrument Sans 400/500/600/700, fallback `-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`.
  Base 14px / 1.4. Eyebrow 12.5px caps, letter-spacing .06em, muted. Page title 34–40px, weight 500, letter-spacing −0.03em.
- Light colours: ink `#0b1020`, ink-2 `#1c2233`, muted `#5b6275`, accent `#3d3df2` (hover `#2f2fd9`), red `#e5383b` / text
  `#c7282b` / wash `rgba(229,56,59,.09)`, green `#12a05c` / text `#0b7a45` / wash `rgba(18,160,92,.10)`, hairline
  `rgba(11,16,32,.06–.08)`.
- Page shell: full-bleed soft gradient `#e2e7fc → #edf0fc → #fafbff` with slowly drifting radial glows and a grain texture
  (grain PNG tiled at 128px); a frosted, grainy window (radius 28px, `rgba(244,246,255,.36)`, `backdrop-filter: blur(42px)
  saturate(135%)`, border `rgba(255,255,255,.45)`, grain overlay) holding the sidebar (~228px) and the main panel (radius 20px,
  `rgba(255,255,255,.74)`, blur 18px). Content in a centred column (max ~820px on Home, ~1040px elsewhere).
- Components: hairline panels `.pn` (radius 20–22px, `rgba(255,255,255,.72)`, no heavy shadows); stat tiles; pill buttons
  `.pillbtn` (32–38px, fully rounded, ink; `.ghost`, `.agent` variants); segmented `.seg`; tags `.tag` (`.g` green, `.r` red,
  `.i` accent); round company badges `.lg` (30px white circle); citation chips `.cite`; prompt box `.compose`; question chips
  `.qk`; step indicator `ol.steps`; timeline `.timeline/.tl`; tables `.tbl` inside scrolling `.tblwrap` with sticky header.
- Charts are real SVG driven by real data only: segmented meters, donuts, progress rings, stacked share bars, small bar charts,
  swimlane timeline. Never plot numbers we do not have.
- Motion: content rises in once (opacity/translateY 10px, 620ms, `cubic-bezier(.23,1,.32,1)`, ~50ms stagger); hover lifts
  1–2px; these follow prefers-reduced-motion. The background drift is always on (DECISIONS.md 2).

## Dark mode (required, user-switchable)
- A "Dark mode / Light mode" switch at the bottom of the sidebar (moon/sun icon + small switch); on phones a moon/sun icon
  button in the header. Persisted (localStorage, prefers-color-scheme on first visit), app-wide, via `data-theme` on `<html>`
  and CSS variables, with no flash on load.
- Dark is black and silver, **no blue or indigo anywhere**: background black with silver-grey radial gradients
  (`rgba(196,198,206,.17)` bottom-left, `rgba(150,152,160,.11)` top-right) over `#0b0b0c → #000 → #101012`, grain in screen
  blend. Window `rgba(22,22,24,.55)`, main `rgba(12,12,13,.72)`, panels `rgba(255,255,255,.045)` with `rgba(255,255,255,.08)`
  borders. Text `#ececee`, muted `#9d9da5`. Primary buttons silver/white `#f2f2f4` with black text. Chart fills silver gradients
  `#f4f4f6 → #9a9aa2`; inactive graphite `#55555c`. Status colours muted: red `#fca5a5` on `rgba(248,113,113,.14)`, green
  `#6ee7b7` on `rgba(52,211,153,.12)`. Contrast ≥ 4.5:1. The full overrides are the DARK block in scoutwell.css plus per-screen
  dark rules in each screen's helmet `<style>`.

## Layout rules
- No long scrolling pages: every desktop screen fits in about 900–1050px at 1440x900. Split long content with tabs or a section
  switcher, side-by-side columns, card grids, horizontal rows, pagination, tables that scroll inside their panel with a sticky
  header, and "show more". Keep everything reachable.
- Phone: header plus bottom tab bar (Today, Applications, Jobs, Record); grids collapse to one column; tables scroll
  horizontally inside their panel. The two phone screens are the reference.

## Screens (confirm routes in REDESIGN_PLAN.md)
Today and the agent: Main (Home), 02-today-matches, 03-today-why-not, 29-ask-the-agent. Onboarding: 00-onboarding-01…07,
27-setup-model-key, 28-onboarding (shared 7-step indicator; done steps link back). Matches and jobs: 04-match-detail (tabs
Overview · Evidence · Job text · Constraints), 05-tailor-resume, 06-jobs-search, 07-job-detail (tabs Requirements · Description ·
Facts). Applications and campaigns: 08-applications-board, 09 packet approval, 10 timeline, 11 dossier, 12 crew, 13 packet
blocked, 14 prep, 15 follow-ups (one shared campaign header and tab strip). Record, agents and control: 16-your-record (tabs
Facts · Constraints · Preferences · Documents · Change log), 17-agent-runs, 18/19 flight recorder, 23-costs, 24-evals. Hiring:
20/21/22 (shared Roles/Answers/Team sub-nav). Settings and trust: 26-settings (section list left, one card right; `#s-delete`
deep link), 25-trust. Theme references 30-dark-*, 30-phone-* (not routes).

## How to work
- Wire each screen to real data and existing actions; keep the design's exact copy unless it conflicts with real data.
- After each screen, take screenshots at 1440x900 in light and dark (and 390x844 for phone layout) and compare side by side with
  the handoff screenshots; fix spacing, type, colour and alignment. No horizontal overflow; no desktop screen past ~1050px.
- Accessibility: real `<button>`/`<a>`/`<label>`; `aria-current` on active nav/tab/step; `aria-label` on icon-only buttons;
  charts get `role="img"` and an `aria-label` with the numbers; visible focus rings in both modes; contrast ≥ 4.5:1.
- Small commits, one per screen group, each with a short description.
