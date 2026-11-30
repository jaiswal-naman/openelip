# Chat module (vendored)

The Agent screen's chat UI: a list of earlier chats, a centred thread, per-turn activity rows ("Thought", one row per tool call that
opens to its log, file rows), the answer as Markdown, and a large composer.

- Source: the owner's private repo `jaiswal-naman/chat-module`, branch `v2`, commit `ade0787`
  (`web/src/ChatScreen.tsx`, `web/src/events.ts`, `web/src/styles.css`).
- Its protocol and host props are in that repo's `docs/PROTOCOL.md` and `docs/INJECTION.md`.
- Scoutwell feeds it from `../adapter.ts` (Scoutwell's chat stream in, the module's events out) and draws it in
  `../AgentScreen.tsx`. The module's demo fallback (`playLocal`) never runs here: the screen is always given `fetchReply`.

## What was changed

Kept to what Scoutwell's TypeScript and lint settings, its look, or its host needs. Everything else is the original.

`ChatScreen.tsx`
- `"use client"` at the top (it uses hooks).
- Lint (React Compiler rules): the Thinking row's open state follows `streaming` while rendering, not in an effect; the
  two turn ids use `crypto.randomUUID()` instead of `Date.now()`.
- The status icons take their colour from CSS (`.activity.complete .mark` and so on) instead of hard-coded hex values, so
  they follow the theme.
- New optional prop `brand`: the sidebar's wordmark (default stays "Chat module").
- `empty` may also be a function that gets `send`, so the empty state can offer starter prompts that send a message.
- The composer's textarea has an `aria-label` (the placeholder text).
- A chat with no turns and the default title "New chat" is not listed, and "New chat" opens the empty one that exists
  instead of making another.

`events.ts`
- New event `message_replace` (`content` is the answer so far, whole): used after a reconnect, when the API sends a
  snapshot, and when a citation arrives after the text it belongs to. Nothing else changed.

`styles.css`
- The module's own palette and fonts are replaced by Scoutwell's tokens (`tokens.css`): `--bg`, `--line`, `--muted` are
  inherited from `:root` (they have the same names), the other module names map to a token (`--panel` to `--surface`,
  `--ink` to `--text`, `--soft` to `--surface-2`, `--green` to `--ok`, `--red` to `--redline`); user bubble, send button
  and Submit use `--accent` / `--on-accent`; fonts are `--font-sans` and `--font-mono`; light and dark follow the tokens.
  All rules still sit under `.chat-module`.
- The grid has `grid-template-rows: minmax(0, 1fr)`, so the thread scrolls inside the page's height.
- The composer shows a focus ring when the textarea has focus.

Redesign (design/scoutwell-handoff/screens/29-ask-the-agent.dc.html), on top of the changes above:
- Layout: one column (host head, a row of chat controls, the thread as `role="log"`, a dock) instead of the sidebar grid. The
  `sidebar`, `brand` and `aside` props are gone; the earlier chats are behind an "Earlier chats" button (a list that opens
  under it, closed by a pick, Escape or a click elsewhere; the open chat has `aria-current`). New chat sits beside it and
  still reuses the empty chat. A phone now reaches the chat list too.
- New optional props: `bar` (host content left of the controls), `avatar` and `answerHeader` (beside and at the top of each
  answer, which is an `<article aria-label="Agent answer">` panel), `renderLink` (how a Markdown link in an answer is drawn:
  Scoutwell draws citation chips), `suggestions` (chips over the prompt box: a pick fills the box, it is not sent), `note`
  (the line under the box), `label` (the box's accessible name).
- `styles.css` is rewritten to the redesign's panel, user bubble, question chips and prompt box, tokens only.
