# Chat module (vendored)

The Agent screen's chat UI: a chat list, a centred thread, per-turn activity rows ("Thought", one row per tool call that
opens to its log, file rows), the answer as Markdown, and a large composer.

- Source: the owner's private repo `jaiswal-naman/chat-module`, branch `v2`, commit `ade0787`
  (`web/src/ChatScreen.tsx`, `web/src/events.ts`, `web/src/styles.css`).
- Its protocol and host props are in that repo's `docs/PROTOCOL.md` and `docs/INJECTION.md`.
- OpenElip feeds it from `../adapter.ts` (OpenElip's chat stream in, the module's events out) and draws it in
  `../AgentScreen.tsx`. The module's demo fallback (`playLocal`) never runs here: the screen is always given `fetchReply`.

## What was changed

Kept to what OpenElip's TypeScript and lint settings, its look, or its host needs. Everything else is the original.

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
- The module's own palette and fonts are replaced by OpenElip's tokens (`tokens.css`): `--bg`, `--line`, `--muted` are
  inherited from `:root` (they have the same names), the other module names map to a token (`--panel` to `--surface`,
  `--ink` to `--text`, `--soft` to `--surface-2`, `--green` to `--ok`, `--red` to `--redline`); user bubble, send button
  and Submit use `--accent` / `--on-accent`; fonts are `--font-sans` and `--font-mono`; light and dark follow the tokens.
  All rules still sit under `.chat-module`.
- The grid has `grid-template-rows: minmax(0, 1fr)`, so the thread scrolls inside the page's height.
- The composer shows a focus ring when the textarea has focus.

## Not done

On a screen under 800px the module hides its chat list (its own rule); a phone shows the current chat only.
