"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { SparkGlyph } from "@/components/icons/design";
import { Cite } from "@/components/ui/Cite";
import { LinkButton } from "@/components/ui/LinkButton";
import { Tag } from "@/components/ui/Tag";
import { CampaignCard } from "@/features/chat/CampaignCard";
import { ProposalCard } from "@/features/chat/ProposalCard";
import type { CampaignProposal } from "@/features/chat/reply";
import type { Proposal } from "@/features/chat/queries";
import { todayQuery, whyNotQuery } from "@/features/matches/queries";
import { groupWhyNot } from "@/features/matches/WhyNotList";
import { suggestedQuestions } from "@/features/today/home";
import { useApi } from "@/lib/api/context";
import { messageIdOf, saveActivity } from "./activity";
import { createAgentReply } from "./adapter";
import styles from "./agent.module.css";
import { type ChatSession, ChatScreen } from "./chat-module/ChatScreen";
import type { Turn } from "./chat-module/events";
import "./chat-module/styles.css";
import { blankChat, dateTitle, titleFrom, turnsFromTranscript } from "./history";
import { type PastSession, pastSessionsQuery, transcript } from "./queries";
import { answeredFrom, sourcesOf } from "./sources";

/** Asked when today gives nothing to ask about (no matches yet, nothing screened out). */
const STARTERS = [
  "Which of my matches fits my experience best, and why?",
  "What is missing from my record for my top match?",
  "Find remote backend jobs in India",
];

/** What the agent's tools read (backend/app/chat/tools.py): shown as the scope of its answers. */
const SCOPE = ["Your record", "Your matches", "Your applications", "Open jobs"];

const NOTE = "Answers come only from your record, your matches, your applications and open jobs, and cite what they used.";

function DocGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V4.5a1 1 0 0 1 1-1z" />
      <path d="M14 3.5V8h4" />
    </svg>
  );
}

/** The page head (design 29): eyebrow, title and the way back to Today. */
function Head({ notice }: { notice?: ReactNode }) {
  return (
    <div className={`${styles.head} rise`}>
      <p className={`t-eyebrow muted ${styles.eyebrow}`}>Ask the agent</p>
      <div className={styles.top}>
        <h1 className="t-page">Your agent, with sources.</h1>
        <span className={styles.back}>
          <LinkButton href="/app/today" variant="secondary" size="sm">
            <ArrowLeft size={14} aria-hidden /> Back to Today
          </LinkButton>
        </span>
      </div>
      {notice}
    </div>
  );
}

/** What the agent can read, as tags beside the chat controls. */
const scope = (
  <ul className={styles.scope} aria-label="What the agent can read">
    {SCOPE.map((item) => (
      <li key={item}>
        <Tag tone="accent">{item}</Tag>
      </li>
    ))}
  </ul>
);

const orb = (
  <span className={styles.orb} aria-hidden="true">
    <SparkGlyph />
  </span>
);

/** A citation in an answer: a chip that opens what it cites. */
function citeLink(href: string, children: ReactNode) {
  if (!href.startsWith("/")) return <>{children}</>; // the adapter links only to this app's pages
  const label = typeof children === "string" ? children : Array.isArray(children) ? children.join("") : "";
  return (
    <Cite href={href} label={label ? `Source: ${label}` : undefined}>
      <DocGlyph />
      {children}
    </Cite>
  );
}

/** The line at the top of an answer: who answered, and from what kinds of thing. */
function answerHeader(turn: Turn) {
  const line =
    turn.status === "streaming" ? "working on it" : turn.status === "error" ? "could not finish" : answeredFrom(sourcesOf(turn.content));
  return (
    <p className={styles.answerHead}>
      <b>Agent</b>
      <span aria-hidden="true">·</span>
      <span>{line}</span>
    </p>
  );
}

/** Today's questions (the same as Home's), or the starters when today has nothing to ask about. */
function useSuggestions(): string[] {
  const api = useApi();
  const day = useQuery(todayQuery(api));
  const localDate = day.data?.local_date ?? null;
  const held = useQuery({ ...whyNotQuery(api, localDate ?? ""), enabled: localDate !== null && day.data?.run != null });
  if (!day.data) return STARTERS.slice(0, 2);
  const screenedOut = held.data !== undefined ? groupWhyNot(held.data, day.data.run).reduce((sum, group) => sum + group.total, 0) : 0;
  const today = suggestedQuestions(day.data.matches, screenedOut);
  return (today.length > 0 ? today : STARTERS).slice(0, 3);
}

/**
 * A question handed over in the address (`/app/agent?q=…`, from the command bar): sent once, then dropped from the address
 * so a reload does not ask it again.
 */
function AskFromAddress({ send }: { send: (text: string) => void }) {
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    const url = new URL(window.location.href);
    const question = url.searchParams.get("q")?.trim();
    if (!question) return;
    url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
    send(question);
  }, [send]);
  return null;
}

/**
 * Under an answer: its sources, then what the agent proposed in this turn, with the buttons the panel had (nothing happens
 * until a press).
 */
function answerFooter(turn: Turn) {
  const sources = turn.status === "streaming" ? [] : sourcesOf(turn.content);
  const cards = turn.cards.filter((card) => card.card_type === "proposal" || card.card_type === "campaign_proposal");
  if (sources.length === 0 && cards.length === 0) return null;
  return (
    <>
      {cards.length > 0 && (
        <div className={styles.cards}>
          {cards.map((card) =>
            card.card_type === "proposal" ? (
              <ProposalCard key={`p-${card.order}`} proposal={card.content as unknown as Proposal} />
            ) : (
              <CampaignCard key={`c-${card.order}`} offer={card.content as unknown as CampaignProposal} />
            ),
          )}
        </div>
      )}
      {sources.length > 0 && (
        <div className={styles.sources}>
          <span>Sources</span>
          {sources.map((source) => (
            <Cite key={source.label} href={source.href}>
              {source.label}
            </Cite>
          ))}
        </div>
      )}
    </>
  );
}

/** The chats to start with: a new one, then the earlier ones, those with no messages fetched yet named by their date. */
function startingChats(past: PastSession[], agent: ReturnType<typeof createAgentReply>) {
  const chats: ChatSession[] = [blankChat()];
  const unloaded = new Set<string>();
  for (const session of past) {
    agent.bind(session.id, session.id);
    if (session.messages === null) {
      unloaded.add(session.id);
      chats.push({ id: session.id, title: dateTitle(session.at), turns: [] });
    } else {
      chats.push({ id: session.id, title: titleFrom(session.messages) ?? dateTitle(session.at), turns: turnsFromTranscript(session.id, session.messages, agent) });
    }
  }
  return { chats, unloaded };
}

function Screen({ past }: { past: PastSession[] }) {
  const api = useApi();
  const suggestions = useSuggestions();
  const [agent] = useState(() => createAgentReply({ api }));
  const [start] = useState(() => startingChats(past, agent));
  // `chats` goes to the module only to change what it holds (an older chat's messages arriving); it keeps its own list
  // otherwise, and reports every change, which `latest` keeps for that purpose.
  const [chats, setChats] = useState(start.chats);
  const latest = useRef(start.chats);
  const unloaded = useRef(start.unloaded);
  const kept = useRef(new Set<string>());
  const [activeId, setActiveId] = useState(start.chats[0].id);
  const [loading, setLoading] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function openChat(id: string) {
    setActiveId(id);
    setFailed(false);
    if (!unloaded.current.delete(id)) return;
    setLoading(id);
    try {
      const messages = await transcript(api, id);
      const turns = turnsFromTranscript(id, messages, agent);
      const next = latest.current.map((chat) => (chat.id === id ? { ...chat, title: titleFrom(messages) ?? chat.title, turns } : chat));
      latest.current = next;
      setChats(next);
    } catch {
      unloaded.current.add(id); // opened again, it tries again
      setFailed(true);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className={styles.frame}>
      <ChatScreen
        chats={chats}
        onChatsChange={(next) => {
          latest.current = next;
          // An answer that has finished keeps its activity rows for the next visit, once
          for (const chat of next) {
            for (const turn of chat.turns) {
              const id = turn.role === "assistant" && turn.status !== "streaming" ? messageIdOf(turn) : null;
              if (id !== null && !kept.current.has(id)) {
                kept.current.add(id);
                saveActivity(id, turn);
              }
            }
          }
        }}
        onActiveChatChange={(id) => void openChat(id)}
        fetchReply={agent.fetchReply}
        header={
          <Head
            notice={
              failed && (
                <p role="alert" className={styles.notice}>
                  That chat could not be loaded. Open it again to retry.
                </p>
              )
            }
          />
        }
        bar={scope}
        avatar={orb}
        answerHeader={answerHeader}
        renderLink={citeLink}
        turnFooter={answerFooter}
        suggestions={suggestions}
        note={NOTE}
        label="Your message"
        placeholder="Ask a follow-up about your matches, applications or record…"
        empty={(send) =>
          loading !== null && loading === activeId ? (
            <div className={styles.skeleton} role="status">
              <span className="sr-only">Loading this chat.</span>
            </div>
          ) : (
            <div className="answer-row">
              <AskFromAddress send={send} />
              {orb}
              <section className={`assistant ${styles.intro}`} aria-labelledby="agent-intro">
                <h2 id="agent-intro" className={styles.introTitle}>
                  Ask about your search
                </h2>
                <p>
                  The agent reads your record, your matches, your applications and the job index, and cites what it used. It
                  proposes changes; nothing is saved or sent until you confirm.
                </p>
              </section>
            </div>
          )
        }
      />
    </div>
  );
}

/**
 * The full-page Agent: the owner's chat module (see ./chat-module/README.md) fed by Scoutwell's chat API. Earlier chats are
 * read once, fresh on every visit, before the screen is drawn, so it opens with them in place and the list never changes
 * under a message.
 */
export function AgentScreen() {
  const api = useApi();
  const past = useQuery(pastSessionsQuery(api));
  if (past.isPending || !past.isFetchedAfterMount) {
    return (
      <div className={styles.frame}>
        <Head />
        <div className={styles.skeleton} role="status">
          <span className="sr-only">Loading your chats.</span>
        </div>
      </div>
    );
  }
  // A list that could not be read starts the page with a new chat only: the agent still answers
  return <Screen past={past.data ?? []} />;
}
