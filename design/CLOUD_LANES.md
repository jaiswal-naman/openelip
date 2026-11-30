# Cloud screen lanes: shared rules (read whole, follow exactly)

You are one of several parallel cloud sessions rebuilding Scoutwell's screens in the owner's approved redesign. Your lane file
is `design/lanes/<your lane>.md`: it names your screens, the files you own and anything special. Everything else is here.

## Start
1. `git fetch origin && git checkout -b redesign/lane-<your lane> origin/redesign/base`.
2. Read, in order: AGENTS.md / CLAUDE.md; design/IMPLEMENTATION_BRIEF.md (the owner's brief: follow it exactly);
   design/DECISIONS.md (the owner's decisions: they override the design); design/REDESIGN_PLAN.md (screen → route map, data,
   TODO(backend) list); your lane file; then the code your screens live in.
3. The design for each screen: design/scoutwell-handoff/screens/<screen>.dc.html (structure, exact copy, states,
   interactions, per-screen styles in its helmet <style>), design/scoutwell-handoff/styles/scoutwell.css (shared system) and the
   target look in design/scoutwell-handoff/screenshots/light/<screen>.png and screenshots/dark/<screen>.png.

## Build on the foundation, do not redo it
The shell (background, frosted window, sidebar, theme switch, phone bars), tokens, Instrument Sans and the shared components
are done: web/src/components/ui (Panel, StatTile, Button/LinkButton pills, Segmented, Tag, CompanyBadge, Cite, Compose,
QuestionChips, Steps, Timeline, DataTable, States, TitleBlock, CrewPlate, ...), web/src/components/charts (SegmentMeter,
Donut, ShareBar, BarChart, Legend, ...), the ⌘K command bar (web/src/features/command). Use them. If a screen truly needs a
new shared piece, add it in your own feature folder first; only change a shared component in a backwards-compatible way, and
say so in your report. Never edit web/src/components/shell/*, the tokens or another lane's files.

## Data and behaviour
- Wire every screen to real data and existing actions through the existing queries (web/src/features/*/queries.ts,
  web/src/lib/api). New backend endpoints already on redesign/base: GET /v1/decisions/counts (screened-out counts by outcome
  and reason), undismiss a match, /v1/jobs source filter with meta.sources counts, typed interview prep on the campaign
  detail, `waiting_for_approval` on runs, eval suite history. Read web/src/lib/api/schema.d.ts for exact shapes.
- Never plot or show a number the API does not give. Where the design needs data the backend lacks, build the UI, show an
  honest empty state, and leave `TODO(backend): <reason>` in the code.
- Keep the design's exact copy unless it conflicts with real data or a product rule in docs/ (approval before anything goes
  out; evidence quotes; honest numbers). Nothing may send outward without the person's approval.
- No long scrolling pages: fit about 900–1050px at 1440x900 using tabs, columns, pagination, scrolling tables, "show more".
- Light and dark both (dark is black and silver, no blue or indigo). Phone width 390: one column, tables scroll inside their
  panel, nothing overflows.
- Accessibility: real buttons, links and labels; aria-current on active tab/nav/step; aria-label on icon-only buttons;
  charts role="img" with an aria-label holding the numbers; visible focus; contrast ≥ 4.5:1.
- Speed: render from cached queries (TanStack Query), no waterfalls; prefetch on the server page the way existing pages do;
  never block a click on a slow request; skeletons, not blank screens.

## Test
- `cd web && pnpm install --frozen-lockfile`; then `pnpm typecheck`, `pnpm lint`, and Vitest for every file you touch plus
  the existing tests of your features (`pnpm vitest run <paths>`). Update tests whose copy or structure changed; add tests for
  new behaviour (tabs, pagination, empty states, actions).
- Seeing it: if Docker works in your environment, start the demo stack the way .github/workflows/e2e.yml does (demo compose
  file, fake model, seed scripts the e2e specs call) and open your screens with Playwright at 1440x900 light and dark and at
  390x844; compare with the design screenshots and fix differences. If Docker is not available, say so in your report and
  rely on component tests with realistic fixtures; the coordinator checks every screen visually after merging.
- Run the browser specs that cover your screens if you could start the stack (web/tests/e2e); update their selectors when the
  design changed the structure.

## Finish
- Small commits, each message ending with:
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_019r3Z3gKt1RrNNah5SWq6kq
- `git push origin redesign/lane-<your lane>`. Do not open a pull request, do not merge, do not push any other branch.
- End your session with a report: screens done, files changed, data wired, TODO(backend) notes, tests run and results,
  whether you saw the screens rendered (and how), anything not matching the design yet, and the pushed commit hash.
