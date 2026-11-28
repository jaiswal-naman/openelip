export type ChatEvent = {
  type: string
  content?: string | Record<string, unknown>
  tool_name?: string
  status?: string
  execution_id?: string
  tool_execution_id?: string
  metadata?: {
    thought?: string
    app_name?: string
    current_step?: string
  }
  result?: string
  error?: string
  file_name?: string
  file_path?: string
  card_type?: string
  [key: string]: unknown
}

export type ThinkingSegment = { content: string; position: number; order: number }
export type ToolLog = {
  execution_id: string
  name: string
  status: "processing" | "complete" | "failed"
  thought: string
  app_name: string
  step: string
  result: string
  position: number
  order: number
}
export type ChatCard = { card_type: string; content: QuestionContent | Record<string, unknown>; position: number; order: number }
export type FileRow = { file_name: string; file_path: string; position: number; order: number }

export type QuestionOption = {
  id: string
  label: string
  value: string
  description?: string
  allow_custom_input?: boolean
}

export type QuestionContent = {
  id?: string
  question_id?: string
  title?: string
  question: string
  options: QuestionOption[]
  multi_select?: boolean
  current_question?: number
  total_questions?: number
  can_skip?: boolean
}

export type Turn = {
  id: string
  role: "user" | "assistant"
  content: string
  raw: string
  thinking_segments: ThinkingSegment[]
  tools: ToolLog[]
  cards: ChatCard[]
  files: FileRow[]
  status: "streaming" | "complete" | "error" | "cancelled"
  error: string | null
  thinking_started_at: number | null
  thinking_duration_ms: number | null
  _order: number
}

export type Block =
  | { kind: "text"; text: string }
  | { kind: "thinking"; data: ThinkingSegment }
  | { kind: "tool"; data: ToolLog }
  | { kind: "file"; data: FileRow }
  | { kind: "card"; data: ChatCard }

const QUESTION_CARD_RE = /<question_card>([\s\S]*?)<\/question_card>/g

export function newAssistantTurn(id: string): Turn {
  return {
    id,
    role: "assistant",
    content: "",
    raw: "",
    thinking_segments: [],
    tools: [],
    cards: [],
    files: [],
    status: "streaming",
    error: null,
    thinking_started_at: null,
    thinking_duration_ms: null,
    _order: 0,
  }
}

function nextOrder(turn: Turn): number {
  turn._order += 1
  return turn._order
}

function visible(raw: string): string {
  const at = raw.indexOf("<question_card")
  return at === -1 ? raw : raw.slice(0, at)
}

function closeThinking(turn: Turn, now: number) {
  if (turn.thinking_started_at == null || turn.thinking_duration_ms != null) return
  turn.thinking_duration_ms = Math.max(0, Math.round(now - turn.thinking_started_at))
}

function findTool(turn: Turn, event: ChatEvent, name: string): ToolLog | undefined {
  const executionId = String(event.execution_id || event.tool_execution_id || "")
  if (executionId) {
    for (let i = turn.tools.length - 1; i >= 0; i -= 1) {
      if (turn.tools[i].execution_id === executionId) return turn.tools[i]
    }
  }
  const matches = turn.tools.filter((tool) => tool.name === name)
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    if (matches[i].status === "processing") return matches[i]
  }
  return matches[matches.length - 1]
}

function attachQuestionCards(turn: Turn) {
  for (const match of turn.raw.matchAll(QUESTION_CARD_RE)) {
    try {
      const payload = JSON.parse(match[1].trim()) as QuestionContent
      if (!payload || typeof payload !== "object") continue
      turn.cards.push({
        card_type: "question",
        content: payload,
        position: turn.content.length,
        order: nextOrder(turn),
      })
    } catch {
      continue
    }
  }
}

export function applyEvent(turn: Turn, event: ChatEvent, now = Date.now()): Turn {
  const next: Turn = {
    ...turn,
    thinking_segments: turn.thinking_segments.map((item) => ({ ...item })),
    tools: turn.tools.map((item) => ({ ...item })),
    cards: turn.cards.map((item) => ({ ...item, content: item.content })),
    files: turn.files.map((item) => ({ ...item })),
  }
  const kind = event.type

  if (kind === "thinking") {
    if (next.thinking_started_at == null) next.thinking_started_at = now
    const piece = String(event.content || "")
    const position = next.content.length
    const segments = next.thinking_segments
    const last = segments[segments.length - 1]
    if (last && last.position === position) last.content += piece
    else segments.push({ content: piece, position, order: nextOrder(next) })
    return next
  }

  if (kind === "message_chunk") {
    closeThinking(next, now)
    next.raw += String(event.content || "")
    next.content = visible(next.raw)
    return next
  }

  if (kind === "message_replace") {
    // The host's text so far, whole: a snapshot after a reconnect, or a link that became known late.
    next.raw = String(event.content || "")
    next.content = visible(next.raw)
    return next
  }

  if (kind === "tool_call") {
    closeThinking(next, now)
    const name = String(event.tool_name || "Tool")
    const status = String(event.status || "processing")
    const metadata = event.metadata || {}
    if (status === "starting" || status === "processing") {
      next.tools.push({
        execution_id: String(event.execution_id || event.tool_execution_id || `${name}-${next.tools.length + 1}`),
        name,
        status: "processing",
        thought: String(metadata.thought || ""),
        app_name: String(metadata.app_name || ""),
        step: String(metadata.current_step || ""),
        result: "",
        position: next.content.length,
        order: nextOrder(next),
      })
      return next
    }
    const tool = findTool(next, event, name)
    if (tool) tool.status = status === "complete" ? "complete" : "failed"
    return next
  }

  if (kind === "tool_result") {
    closeThinking(next, now)
    const name = String(event.tool_name || "Tool")
    const result = String(event.result ?? event.content ?? "")
    const failed = event.status === "failed" || event.status === "error"
    const tool = findTool(next, event, name)
    if (!tool) {
      next.tools.push({
        execution_id: String(event.execution_id || name),
        name,
        status: failed ? "failed" : "complete",
        thought: "",
        app_name: "",
        step: "",
        result,
        position: next.content.length,
        order: nextOrder(next),
      })
      return next
    }
    tool.status = failed ? "failed" : "complete"
    if (result) tool.result += result
    return next
  }

  if (kind === "file_card") {
    next.files.push({
      file_name: String(event.file_name || "file"),
      file_path: String(event.file_path || ""),
      position: next.content.length,
      order: nextOrder(next),
    })
    return next
  }

  if (kind === "card") {
    next.cards.push({
      card_type: String(event.card_type || "card"),
      content: (event.content as QuestionContent) || {},
      position: next.content.length,
      order: nextOrder(next),
    })
    return next
  }

  if (kind === "complete" || kind === "done" || kind === "end") {
    closeThinking(next, now)
    next.content = visible(next.raw)
    attachQuestionCards(next)
    next.status = "complete"
    return next
  }

  if (kind === "stream_cancelled") {
    closeThinking(next, now)
    next.status = "cancelled"
    if (!next.content) next.content = "Stopped."
    return next
  }

  if (kind === "error") {
    closeThinking(next, now)
    next.status = "error"
    next.error = String(event.error || "Something went wrong")
    return next
  }

  return next
}

export function blocks(turn: Turn): Block[] {
  const markers: Array<{ pos: number; order: number; kind: Block["kind"]; data?: unknown }> = []
  for (const segment of turn.thinking_segments) markers.push({ pos: segment.position, order: segment.order, kind: "thinking", data: segment })
  for (const tool of turn.tools) markers.push({ pos: tool.position, order: tool.order, kind: "tool", data: tool })
  for (const file of turn.files) markers.push({ pos: file.position, order: file.order, kind: "file", data: file })
  for (const card of turn.cards) markers.push({ pos: card.position, order: card.order, kind: "card", data: card })
  markers.sort((a, b) => a.pos - b.pos || a.order - b.order)

  const laid: Block[] = []
  let cursor = 0
  for (const marker of markers) {
    const pos = Math.max(0, Math.min(marker.pos, turn.content.length))
    if (pos > cursor) {
      laid.push({ kind: "text", text: turn.content.slice(cursor, pos) })
      cursor = pos
    }
    if (marker.kind === "thinking") laid.push({ kind: "thinking", data: marker.data as ThinkingSegment })
    else if (marker.kind === "tool") laid.push({ kind: "tool", data: marker.data as ToolLog })
    else if (marker.kind === "file") laid.push({ kind: "file", data: marker.data as FileRow })
    else if (marker.kind === "card") laid.push({ kind: "card", data: marker.data as ChatCard })
  }
  if (cursor < turn.content.length) laid.push({ kind: "text", text: turn.content.slice(cursor) })
  return laid
}

export function demoEvents(message: string): ChatEvent[] {
  const text = message.trim() || "Summarize the last meeting"
  const lowered = text.toLowerCase()
  const events: ChatEvent[] = []
  const thought = `I should look at the notes before I answer, then leave a file the host can open. The user asked: ${text}`
  for (let i = 0; i < thought.length; i += 18) events.push({ type: "thinking", content: thought.slice(i, i + 18) })

  if (lowered.includes("fail") || lowered.includes("error")) {
    events.push({
      type: "tool_call",
      tool_name: "lookup_owner",
      status: "starting",
      execution_id: "lookup_owner-1",
      metadata: { thought: "Find who owns the open action", app_name: "Directory", current_step: "Checking connected accounts" },
    })
    events.push({
      type: "tool_result",
      tool_name: "lookup_owner",
      execution_id: "lookup_owner-1",
      status: "failed",
      result: "No directory is connected for this workspace. Connect one, or name the owner in the next message.",
    })
    const answer = "I could not find an owner because the directory is not connected. Tell me who should take it and I will address the follow-up to them."
    for (const word of answer.split(" ")) events.push({ type: "message_chunk", content: word + " " })
  } else {
    events.push({
      type: "tool_call",
      tool_name: "search_notes",
      status: "starting",
      execution_id: "search_notes-1",
      metadata: { thought: "Search the meeting notes", app_name: "Notes", current_step: "Reading the latest transcript" },
    })
    events.push({
      type: "tool_result",
      tool_name: "search_notes",
      execution_id: "search_notes-1",
      status: "complete",
      result: "Q3 planning, 22 Oct.\n- Ship the chat module as its own package.\n- Keep recording bots out of this path.\n- Naman owns the handoff into the other project.",
    })
    events.push({
      type: "tool_call",
      tool_name: "write_follow_up",
      status: "starting",
      execution_id: "write_follow_up-1",
      metadata: { thought: "Write the follow-up", app_name: "Files", current_step: "Saving follow-up.md" },
    })
    events.push({ type: "file_card", file_name: "follow-up.md", file_path: "artifacts/follow-up.md" })
    events.push({
      type: "tool_result",
      tool_name: "write_follow_up",
      execution_id: "write_follow_up-1",
      status: "complete",
      result: "Saved artifacts/follow-up.md",
    })
    const answer = `Here is the follow-up for “${text}”.\n\nThe notes say the chat module ships on its own, without the in-house recording bot. Naman owns the handoff. I left the short version in \`follow-up.md\`.`
    for (const word of answer.split(" ")) events.push({ type: "message_chunk", content: `${word} ` })
  }

  if (lowered.includes("question") || lowered.includes("ask me")) {
    events.push({
      type: "card",
      card_type: "question",
      content: {
        id: "owner",
        question_id: "owner",
        title: "One choice",
        question: "Who should receive the action items?",
        multi_select: false,
        current_question: 1,
        total_questions: 1,
        can_skip: true,
        options: [
          { id: "naman", label: "Naman", value: "Naman" },
          { id: "ria", label: "Ria", value: "Ria" },
          { id: "other", label: "Someone else", value: "other", description: "Type a name", allow_custom_input: true },
        ],
      },
    })
  }
  events.push({ type: "complete" })
  return events
}

export function pace(event: ChatEvent): number {
  if (event.type === "thinking") return 18
  if (event.type === "message_chunk") return 16
  if (event.type === "complete" || event.type === "done" || event.type === "end") return 0
  return 280
}
