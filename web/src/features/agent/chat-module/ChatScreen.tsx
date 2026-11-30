"use client"

import React, { useEffect, useId, useMemo, useRef, useState } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { ArrowUp, Check, ChevronDown, FileText, LoaderCircle, Plus, RotateCcw, Sparkle, Square, TriangleAlert } from "lucide-react"
import {
  applyEvent,
  blocks,
  demoEvents,
  newAssistantTurn,
  pace,
  type ChatCard,
  type ChatEvent,
  type QuestionContent,
  type ToolLog,
  type Turn,
} from "./events"

export type ChatSession = { id: string; title: string; turns: Turn[] }

export type HostReply = (request: {
  chatId: string
  message: string
  history: { role: string; content: string }[]
  signal: AbortSignal
  token: string | null
}) => Promise<Response>

export type ChatScreenProps = {
  endpoint?: string
  /** 1. Token hook: sent as `Authorization: Bearer` on the module's own fetch, and to `fetchReply`. */
  getToken?: () => string | null | Promise<string | null>
  /** 2. Chats in (replaces the list whenever its identity changes) and out (every change). */
  chats?: ChatSession[]
  activeChatId?: string
  onChatsChange?: (chats: ChatSession[]) => void
  onActiveChatChange?: (id: string) => void
  /** 3. Slots: the top of the page, the row beside the chat controls, the empty state. */
  header?: React.ReactNode
  /** Drawn at the left of the row that holds New chat and the list of earlier chats. */
  bar?: React.ReactNode
  /** A function gets `send`, so the empty state can offer starter prompts that send a message. */
  empty?: React.ReactNode | ((send: (text: string) => void) => React.ReactNode)
  /** Beside each answer (the agent's mark), and the line at the top of its panel. */
  avatar?: React.ReactNode
  answerHeader?: (turn: Turn) => React.ReactNode
  /** How a link in an answer is drawn (a citation chip); the default is a plain link. */
  renderLink?: (href: string, children: React.ReactNode) => React.ReactNode
  /** Suggested questions over the composer: picking one puts it in the box, it is not sent. */
  suggestions?: string[]
  /** The line under the composer (default: how to send). */
  note?: React.ReactNode
  placeholder?: string
  /** The prompt box's accessible name (default: the placeholder). */
  label?: string
  /** 4. Host fetch: replaces the module's own request, and the demo answer is never played. */
  fetchReply?: HostReply
  /** 5. Host content under an answer, drawn after its text and before its error line. */
  turnFooter?: (turn: Turn) => React.ReactNode
}

const FAILED = "The answer could not be loaded."

const NEW_TITLE = "New chat"

function newChat(): ChatSession {
  return { id: crypto.randomUUID(), title: NEW_TITLE, turns: [] }
}

// A chat nothing has been said in is not listed: the screen shows its empty state, and "New chat" reuses it.
const isBlank = (session: ChatSession) => session.turns.length === 0 && session.title === NEW_TITLE

const SUGGESTIONS = [
  "Summarize the last meeting and list the follow-ups",
  "Ask me which owner should get the action items",
  "Show the failed lookup for the owner",
]

function durationLabel(ms: number | null): string {
  if (ms == null || ms < 1000) return "Thought"
  const seconds = Math.round(ms / 1000)
  return seconds < 60 ? `Thought for ${seconds}s` : `Thought for ${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

function Activity({
  label,
  status,
  icon,
  onClick,
  open,
}: {
  label: string
  status: "active" | "complete" | "error"
  icon?: React.ReactNode
  onClick?: () => void
  open?: boolean
}) {
  const mark =
    status === "error" ? (
      <TriangleAlert size={14} />
    ) : status === "active" ? (
      <LoaderCircle size={14} className="spin" />
    ) : (
      <Check size={14} />
    )
  const className = `activity ${status} ${onClick ? "clickable" : ""}`
  const body = (
    <>
      <span className="icon">{icon ?? <span style={{ width: 5, height: 5, borderRadius: 99, background: "var(--faint)" }} />}</span>
      <span className="label" title={label}>{label}</span>
      <span className="mark">
        {onClick && <ChevronDown size={14} style={{ transform: open ? "rotate(180deg)" : undefined, marginRight: 4 }} />}
        {mark}
      </span>
    </>
  )
  if (!onClick) return <div className={className}>{body}</div>
  return (
    <button type="button" className={className} onClick={onClick} aria-expanded={open}>
      {body}
    </button>
  )
}

/** The earlier chats, behind one button: a list that opens under it, closed by a pick, Escape or a click elsewhere. */
function ChatList({ sessions, activeId, onOpen }: { sessions: ChatSession[]; activeId: string; onOpen: (id: string) => void }) {
  const [shown, setShown] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const listId = useId()
  useEffect(() => {
    if (!shown) return
    const away = (event: PointerEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setShown(false)
    }
    document.addEventListener("pointerdown", away)
    return () => document.removeEventListener("pointerdown", away)
  }, [shown])
  return (
    <div
      className="chat-list"
      ref={box}
      onKeyDown={(event) => {
        if (event.key === "Escape" && shown) {
          event.stopPropagation()
          setShown(false)
          box.current?.querySelector<HTMLButtonElement>(".chats-toggle")?.focus()
        }
      }}
    >
      <button type="button" className="chats-toggle" aria-expanded={shown} aria-controls={listId} onClick={() => setShown((value) => !value)}>
        Earlier chats <span className="count">{sessions.length}</span>
        <ChevronDown size={14} aria-hidden style={{ transform: shown ? "rotate(180deg)" : undefined }} />
      </button>
      <div id={listId} className="sessions" hidden={!shown}>
        {sessions.map((session) => (
          <button
            key={session.id}
            type="button"
            className={`session ${session.id === activeId ? "active" : ""}`}
            aria-current={session.id === activeId ? "true" : undefined}
            onClick={() => {
              onOpen(session.id)
              setShown(false)
            }}
          >
            {session.title}
          </button>
        ))}
      </div>
    </div>
  )
}

// The host's empty state, given `send`. A component, so `send` is a prop and not read while ChatScreen renders.
function EmptySlot({ render, send }: { render: (send: (text: string) => void) => React.ReactNode; send: (text: string) => void }) {
  return <>{render(send)}</>
}

function ThinkingRow({ content, streaming, durationMs }: { content: string; streaming: boolean; durationMs: number | null }) {
  const [open, setOpen] = useState(streaming)
  // Scoutwell's lint forbids setState in an effect: the open state follows `streaming` while rendering instead.
  const [wasStreaming, setWasStreaming] = useState(streaming)
  if (wasStreaming !== streaming) {
    setWasStreaming(streaming)
    setOpen(streaming)
  }
  if (!streaming && durationMs != null && durationMs < 1000 && !content.trim()) return null
  return (
    <div>
      <Activity label={streaming ? "Thinking" : durationLabel(durationMs)} status={streaming ? "active" : "complete"} onClick={() => setOpen((value) => !value)} open={open} />
      {open && content && <div className="indent thinking">{content}</div>}
    </div>
  )
}

function ToolRow({ tool }: { tool: ToolLog }) {
  const [open, setOpen] = useState(false)
  const label = tool.thought || tool.app_name || tool.name
  const status = tool.status === "processing" ? "active" : tool.status === "failed" ? "error" : "complete"
  const detail = [tool.step, tool.result].filter(Boolean).join("\n\n")
  return (
    <div>
      <Activity label={label} status={status} onClick={detail ? () => setOpen((value) => !value) : undefined} open={open} />
      {open && detail && <div className="indent"><pre className="log">{detail}</pre></div>}
    </div>
  )
}

function QuestionCard({ card, ready, onAnswer }: { card: ChatCard; ready: boolean; onAnswer: (answer: string) => void }) {
  const content = card.content as QuestionContent
  const custom = content.options?.find((option) => option.allow_custom_input)
  const [selected, setSelected] = useState<string[]>([])
  const [customText, setCustomText] = useState("")
  const [sent, setSent] = useState(false)
  if (sent) return null
  const customSelected = !!custom && selected.includes(custom.value)
  const canSend = selected.length > 0 && !(customSelected && !customText.trim())
  const toggle = (value: string) => {
    if (content.multi_select) setSelected((prev) => (prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]))
    else setSelected([value])
  }
  const submit = () => {
    if (!ready || !canSend) return
    setSent(true)
    const values = selected.map((value) => (custom && value === custom.value ? customText.trim() : value))
    onAnswer(values.join(", "))
  }
  return (
    <div className="question">
      <p className="kicker">{content.title || "Question"} · {content.current_question || 1} of {content.total_questions || 1}</p>
      <h3>{content.question}</h3>
      <div className="options">
        {(content.options || []).map((option) => (
          <button key={option.id} type="button" className={`option ${selected.includes(option.value) ? "selected" : ""}`} onClick={() => toggle(option.value)}>
            {option.label}
            {option.description && <small>{option.description}</small>}
          </button>
        ))}
      </div>
      {customSelected && <textarea className="custom" rows={2} value={customText} placeholder="Name" onChange={(event) => setCustomText(event.target.value)} />}
      <div className="question-actions">
        <button type="button" className="submit" disabled={!ready || !canSend} onClick={submit}>Send</button>
        {content.can_skip && (
          <button type="button" className="skip" disabled={!ready} onClick={() => { if (!ready) return; setSent(true); onAnswer("Skipped") }}>Skip</button>
        )}
      </div>
    </div>
  )
}

function AssistantView({
  turn,
  onAnswer,
  onRetry,
  footer,
  avatar,
  heading,
  links,
}: {
  turn: Turn
  onAnswer: (answer: string) => void
  onRetry?: () => void
  footer?: React.ReactNode
  avatar?: React.ReactNode
  heading?: React.ReactNode
  links?: Components
}) {
  const laid = useMemo(() => blocks(turn), [turn])
  const thinkingLive = turn.status === "streaming" && turn.thinking_segments.length > 0 && turn.tools.length === 0 && !turn.content
  return (
    <div className="answer-row">
    {avatar}
    <article className="assistant" aria-label="Agent answer">
      {heading}
      {laid.map((block, index) => {
        if (block.kind === "thinking") {
          return <ThinkingRow key={`t-${block.data.order}`} content={block.data.content} streaming={thinkingLive && index === laid.length - 1} durationMs={turn.thinking_duration_ms} />
        }
        if (block.kind === "tool") return <ToolRow key={block.data.execution_id} tool={block.data} />
        if (block.kind === "file") {
          return (
            <div key={`f-${block.data.order}`}>
              <Activity label={block.data.file_name} status="complete" icon={<FileText size={14} />} />
              {block.data.file_path && <div className="indent"><p className="file-path">{block.data.file_path}</p></div>}
            </div>
          )
        }
        if (block.kind === "card" && block.data.card_type === "question") {
          return <QuestionCard key={`c-${block.data.order}`} card={block.data} ready={turn.status !== "streaming"} onAnswer={onAnswer} />
        }
        if (block.kind === "text") {
          const streamingTail = turn.status === "streaming" && index === laid.length - 1
          return (
            <div key={`p-${index}`} className={`prose ${streamingTail ? "caret" : ""}`}>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={links}>{block.text}</ReactMarkdown>
            </div>
          )
        }
        return null
      })}
      {turn.status === "streaming" && laid.length === 0 && <Activity label="Starting" status="active" />}
      {footer}
      {turn.error && (
        <p className="error-line">
          {turn.error}
          {onRetry && (
            <button type="button" className="retry" onClick={onRetry}>
              <RotateCcw size={13} /> Try again
            </button>
          )}
        </p>
      )}
    </article>
    </div>
  )
}

async function readSse(response: Response, onEvent: (event: ChatEvent) => void, signal: AbortSignal) {
  const reader = response.body?.getReader()
  if (!reader) throw new Error("No stream")
  const decoder = new TextDecoder()
  let buffer = ""
  while (!signal.aborted) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const chunks = buffer.split("\n\n")
    buffer = chunks.pop() || ""
    for (const chunk of chunks) {
      const line = chunk.split("\n").find((item) => item.startsWith("data:"))
      if (!line) continue
      onEvent(JSON.parse(line.slice(5).trim()) as ChatEvent)
    }
  }
}

async function playLocal(message: string, onEvent: (event: ChatEvent) => void, signal: AbortSignal) {
  for (const event of demoEvents(message)) {
    if (signal.aborted) return
    const wait = pace(event)
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
    if (signal.aborted) return
    onEvent(event)
  }
}

export function ChatScreen({
  endpoint = "/api/chat",
  getToken,
  chats,
  activeChatId,
  onChatsChange,
  onActiveChatChange,
  header,
  bar,
  empty,
  avatar,
  answerHeader,
  renderLink,
  suggestions = [],
  note,
  placeholder = "Message",
  label,
  fetchReply,
  turnFooter,
}: ChatScreenProps) {
  const [sessions, setSessions] = useState<ChatSession[]>(() => chats ?? [newChat()])
  const [activeId, setActiveId] = useState(() => activeChatId ?? sessions[0].id)
  // Chats in: the host's list and open chat replace the module's whenever they change.
  const [seen, setSeen] = useState({ chats, activeChatId })
  if (seen.chats !== chats || seen.activeChatId !== activeChatId) {
    setSeen({ chats, activeChatId })
    if (chats && chats !== seen.chats) setSessions(chats)
    if (activeChatId && activeChatId !== seen.activeChatId) setActiveId(activeChatId)
  }
  // Chats out: every change the module makes.
  const reported = useRef(sessions)
  useEffect(() => {
    if (reported.current === sessions) return
    reported.current = sessions
    onChatsChange?.(sessions)
  }, [sessions, onChatsChange])
  const [draft, setDraft] = useState("")
  const [source, setSource] = useState<"server" | "preview" | "">("")
  const abortRef = useRef<AbortController | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const active = sessions.find((session) => session.id === activeId) ?? sessions[0]
  const streaming = active.turns.some((turn) => turn.status === "streaming")

  useEffect(() => {
    const node = scroller.current
    if (node) node.scrollTop = node.scrollHeight
  }, [active.turns])

  function updateActive(recipe: (turns: Turn[]) => Turn[]) {
    setSessions((prev) => prev.map((session) => (session.id === activeId ? { ...session, turns: recipe(session.turns) } : session)))
  }

  function open(id: string) {
    setActiveId(id)
    onActiveChatChange?.(id)
  }

  async function send(text: string, drop: string[] = []) {
    const message = text.trim()
    if (!message || streaming) return
    setDraft("")
    const user: Turn = { ...newAssistantTurn(`u-${crypto.randomUUID()}`), role: "user", content: message, status: "complete" }
    const assistant = newAssistantTurn(`a-${crypto.randomUUID()}`)
    const kept = active.turns.filter((turn) => !drop.includes(turn.id))
    setSessions((prev) =>
      prev.map((session) =>
        session.id === activeId
          ? { ...session, title: kept.length === 0 ? message : session.title, turns: [...kept, user, assistant] }
          : session,
      ),
    )
    const history = kept
      .filter((turn) => turn.status === "complete" && turn.content)
      .map((turn) => ({ role: turn.role, content: turn.content }))
    const controller = new AbortController()
    abortRef.current = controller
    const apply = (event: ChatEvent) => {
      updateActive((turns) => turns.map((turn) => (turn.id === assistant.id ? applyEvent(turn, event) : turn)))
    }
    try {
      const token = getToken ? await getToken() : null
      const response = fetchReply
        ? await fetchReply({ chatId: activeId, message, history, signal: controller.signal, token })
        : await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify({ message, history }),
            signal: controller.signal,
          })
      if (!response.ok) throw new Error(String(response.status))
      if (!fetchReply) setSource("server")
      await readSse(response, apply, controller.signal)
    } catch {
      if (controller.signal.aborted) {
        apply({ type: "stream_cancelled" })
        return
      }
      // A host's failure is shown as an error; the demo plays only for the module's own server.
      if (fetchReply) {
        apply({ type: "error", error: FAILED })
        return
      }
      setSource("preview")
      await playLocal(message, apply, controller.signal)
    }
  }

  function retry(index: number) {
    const failed = active.turns[index]
    const asked = active.turns[index - 1]
    if (asked?.role === "user") void send(asked.content, [asked.id, failed.id])
  }

  function stop() {
    abortRef.current?.abort()
  }

  function fresh() {
    const blank = sessions.find(isBlank)
    if (blank) {
      open(blank.id)
      setSource("")
      return
    }
    const chat = newChat()
    setSessions((prev) => [chat, ...prev])
    open(chat.id)
    setSource("")
  }

  const links = useMemo<Components | undefined>(
    () => (renderLink ? { a: ({ href, children }) => <>{renderLink(href ?? "", children)}</> } : undefined),
    [renderLink],
  )
  const listed = sessions.filter((session) => !isBlank(session))

  return (
    <div className="chat-module">
      {header}
      <div className="chat-bar">
        <div className="chat-bar-start">{bar}</div>
        <div className="chat-bar-end">
          <button type="button" className="new-chat" onClick={fresh}><Plus size={14} aria-hidden /> New chat</button>
          {listed.length > 0 && <ChatList sessions={listed} activeId={active.id} onOpen={open} />}
        </div>
      </div>
      <div className="thread" ref={scroller} role="log" aria-label="Conversation">
        {active.turns.length === 0 &&
          ((typeof empty === "function" ? <EmptySlot render={empty} send={(text) => void send(text)} /> : empty) ?? (
            <div className="empty">
              <h1>Ask, then watch the work.</h1>
              <p>Reasoning, tool logs, and the answer stay in one thread. The same events drive this screen in any host project.</p>
              <div className="prompts">
                {SUGGESTIONS.map((prompt) => (
                  <button key={prompt} type="button" className="prompt" onClick={() => send(prompt)}>{prompt}</button>
                ))}
              </div>
            </div>
          ))}
        {active.turns.map((turn, index) =>
          turn.role === "user" ? (
            <div key={turn.id} className="user">{turn.content}</div>
          ) : (
            <AssistantView
              key={turn.id}
              turn={turn}
              onAnswer={send}
              onRetry={fetchReply && turn.status === "error" && !streaming ? () => retry(index) : undefined}
              footer={turnFooter?.(turn)}
              avatar={avatar}
              heading={answerHeader?.(turn)}
              links={links}
            />
          ),
        )}
      </div>
      <div className="dock">
        {suggestions.length > 0 && (
          <ul className="suggestions" aria-label="Suggested questions">
            {suggestions.map((question) => (
              <li key={question}>
                <button
                  type="button"
                  className="suggestion"
                  onClick={() => {
                    setDraft(question)
                    input.current?.focus()
                  }}
                >
                  <Sparkle size={14} aria-hidden />
                  <span>{question}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault()
            void send(draft)
          }}
        >
          <textarea
            ref={input}
            rows={2}
            aria-label={label ?? placeholder}
            value={draft}
            placeholder={placeholder}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void send(draft)
              }
            }}
          />
          {streaming ? (
            <button type="button" className="stop" onClick={stop} aria-label="Stop"><Square size={13} aria-hidden /></button>
          ) : (
            <button type="submit" className="send" disabled={!draft.trim()} aria-label="Send"><ArrowUp size={17} strokeWidth={2.2} aria-hidden /></button>
          )}
        </form>
        <p className="status-line">
          {note ?? (source === "server" ? "Connected to the chat server." : source === "preview" ? "Local preview. Start the Python server to use a real model." : "Enter sends. Shift+Enter adds a line.")}
        </p>
      </div>
    </div>
  )
}
