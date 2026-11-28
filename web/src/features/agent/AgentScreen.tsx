"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { CampaignCard } from "@/features/chat/CampaignCard";
import { ProposalCard } from "@/features/chat/ProposalCard";
import type { CampaignProposal } from "@/features/chat/reply";
import type { Proposal } from "@/features/chat/queries";
import { useApi } from "@/lib/api/context";
import { messageIdOf, saveActivity } from "./activity";
import { createAgentReply } from "./adapter";
import styles from "./agent.module.css";
import { type ChatSession, ChatScreen } from "./chat-module/ChatScreen";
import type { Turn } from "./chat-module/events";
import "./chat-module/styles.css";
import { blankChat, dateTitle, titleFrom, turnsFromTranscript } from "./history";
import { type PastSession, pastSessionsQuery, transcript } from "./queries";

const STARTERS = [
  "Which of my matches fits my experience best, and why?",
  "What is missing from my record for my top match?",
  "Find remote backend jobs in India",
];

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

/** What the agent proposed in this turn, drawn under its answer with the buttons the panel had: nothing happens until a press. */
function proposalsOf(turn: Turn) {
  const cards = turn.cards.filter((card) => card.card_type === "proposal" || card.card_type === "campaign_proposal");
  if (cards.length === 0) return null;
  return (
    <div className={styles.cards}>
      {cards.map((card) =>
        card.card_type === "proposal" ? (
          <ProposalCard key={`p-${card.order}`} proposal={card.content as unknown as Proposal} />
        ) : (
          <CampaignCard key={`c-${card.order}`} offer={card.content as unknown as CampaignProposal} />
        ),
      )}
    </div>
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
        brand={<strong>Agent</strong>}
        header={
          <div className={styles.head}>
            <h1 className="t-section">Agent</h1>
            {failed && (
              <p role="alert" className={styles.notice}>
                That chat could not be loaded. Open it again to retry.
              </p>
            )}
          </div>
        }
        placeholder="Ask about your search"
        empty={(send) =>
          loading !== null && loading === activeId ? (
            <div className="empty" role="status">
              <p>Loading this chat.</p>
            </div>
          ) : (
            <div className="empty">
              <AskFromAddress send={send} />
              <h2 className={styles.emptyTitle}>Ask about your search</h2>
              <p>The agent reads your record, your matches, your applications and the job index, and cites what it used.</p>
              <div className="prompts">
                {STARTERS.map((prompt) => (
                  <button key={prompt} type="button" className="prompt" onClick={() => send(prompt)}>
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )
        }
        turnFooter={proposalsOf}
      />
    </div>
  );
}

/**
 * The full-page Agent: the owner's chat module (see ./chat-module/README.md) fed by OpenElip's chat API. Earlier chats are
 * read once, fresh on every visit, before the screen is drawn, so it opens with them in place and the list never changes
 * under a message.
 */
export function AgentScreen() {
  const api = useApi();
  const past = useQuery(pastSessionsQuery(api));
  if (past.isPending || !past.isFetchedAfterMount) {
    return (
      <div className={styles.frame}>
        <p role="status" className={styles.loading}>
          Loading your chats.
        </p>
      </div>
    );
  }
  // A list that could not be read starts the page with a new chat only: the agent still answers
  return <Screen past={past.data ?? []} />;
}
