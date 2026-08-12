"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  ArrowLeft, Send, Loader2, User, BookOpen, Lightbulb,
  Plus, MessageSquare, Clock, Trash2, RotateCcw, Star, Square,
  Menu, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Persona } from "@/app/(student)/student/persona/page";
import Image from "next/image";
import {
  upsertSession, getAllSessions, removeSession,
  type StoredChatSession,
} from "@/lib/chat-history";

/* ── Types ──────────────────────────────────────────────────────────────── */

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

interface BackendSession {
  id: string;
  persona_id: string;
  persona_name: string;
  persona_image: string | null;
  topic: string | null;
  messages: Message[];
  created_at: string;
  updated_at: string;
}

const TOPIC_SUGGESTIONS = [
  "Explain a complex concept simply",
  "Help me understand why this matters",
  "Quiz me on the fundamentals",
  "Share your biggest insight",
  "What's your approach to problem-solving?",
];

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

/* ── Props ──────────────────────────────────────────────────────────────── */

interface Props {
  persona: Persona;
  onBack: () => void;
  initialSession?: StoredChatSession;
  onHistoryUpdate?: () => void;
}

/* ── Component ──────────────────────────────────────────────────────────── */

export function PersonaChatWindow({ persona, onBack, initialSession, onHistoryUpdate }: Props) {
  const isSvg = persona.image_url?.includes("dicebear") || persona.image_url?.endsWith(".svg");

  /* ── Chat state ── */
  const [session, setSession] = useState<BackendSession | null>(() =>
    initialSession ? {
      id: initialSession.sessionId,
      persona_id: initialSession.personaId,
      persona_name: initialSession.personaName,
      persona_image: initialSession.personaImage,
      topic: initialSession.topic,
      messages: initialSession.messages,
      created_at: initialSession.createdAt,
      updated_at: initialSession.updatedAt,
    } : null
  );
  const [topicSet, setTopicSet] = useState(!!initialSession);
  const [topic, setTopic] = useState(initialSession?.topic ?? "");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* ── Sidebar history state ── */
  const [storedSessions, setStoredSessions] = useState<StoredChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    initialSession?.sessionId ?? null
  );
  const [hoveredSid, setHoveredSid] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastMsgRef = useRef<string>("");

  /* ── Load this persona's sessions from localStorage ── */
  const reloadSessions = useCallback(() => {
    setStoredSessions(getAllSessions().filter((s) => s.personaId === persona.id));
  }, [persona.id]);

  useEffect(() => { reloadSessions(); }, [reloadSessions]);

  /* ── Auto-scroll ── */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.messages]);

  /* ── Persist to localStorage ── */
  const persist = useCallback((s: BackendSession) => {
    upsertSession({
      sessionId: s.id,
      personaId: persona.id,
      personaName: persona.name,
      personaImage: persona.image_url,
      personaField: persona.famous_field,
      topic: s.topic,
      messages: s.messages.map((m) => ({ role: m.role, content: m.content })),
      createdAt: s.created_at,
      updatedAt: s.updated_at ?? new Date().toISOString(),
    });
    reloadSessions();
    onHistoryUpdate?.();
  }, [persona, onHistoryUpdate, reloadSessions]);

  /* ── Start new session ── */
  const startSession = async (t?: string) => {
    setInitializing(true);
    setError(null);
    try {
      const res = await fetch(`/api/persona/${persona.id}/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: t || topic || undefined }),
      });
      if (res.ok) {
        const s: BackendSession = await res.json();
        setSession(s);
        setTopicSet(true);
        setActiveSessionId(s.id);
        persist(s);
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || err.error || "Failed to start session");
      }
    } catch {
      setError("Failed to start session");
    } finally {
      setInitializing(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  /* ── Send message ── */
  const handleSend = async () => {
    const msg = input.trim();
    if (!msg || sending || !session) return;
    lastMsgRef.current = msg;
    const optimistic: Message = { role: "user", content: msg };
    setSession((prev) => prev ? { ...prev, messages: [...prev.messages, optimistic] } : prev);
    setInput("");
    setSending(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch(`/api/persona/${persona.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id, message: msg }),
        signal: controller.signal,
      });
      if (res.ok) {
        const updated: BackendSession = await res.json();
        setSession(updated);
        persist(updated);
      } else {
        const err = await res.json().catch(() => ({}));
        setSession((prev) => prev ? {
          ...prev,
          messages: [...prev.messages, { role: "assistant", content: err.detail || err.error || "I couldn't respond just now. Please try again." }],
        } : prev);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        // Request was cancelled — revert optimistic message and restore input
        setSession((prev) => prev ? {
          ...prev,
          messages: prev.messages.filter((m) => m !== optimistic),
        } : prev);
        setInput(lastMsgRef.current);
      } else {
        setSession((prev) => prev ? {
          ...prev,
          messages: [...prev.messages, { role: "assistant", content: "I couldn't respond just now. Please try again." }],
        } : prev);
      }
    } finally {
      abortRef.current = null;
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  /* ── Cancel in-flight request ── */
  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  /* ── Load a stored session ── */
  const loadStoredSession = (stored: StoredChatSession) => {
    setSession({
      id: stored.sessionId,
      persona_id: stored.personaId,
      persona_name: stored.personaName,
      persona_image: stored.personaImage,
      topic: stored.topic,
      messages: stored.messages,
      created_at: stored.createdAt,
      updated_at: stored.updatedAt,
    });
    setTopic(stored.topic ?? "");
    setTopicSet(true);
    setActiveSessionId(stored.sessionId);
    setError(null);
    setShowSidebar(false);
  };

  /* ── New chat ── */
  const newChat = () => {
    setSession(null);
    setTopicSet(false);
    setTopic("");
    setActiveSessionId(null);
    setError(null);
    setShowSidebar(false);
  };

  /* ── Delete stored session ── */
  const deleteStored = (e: React.MouseEvent, sid: string) => {
    e.stopPropagation();
    removeSession(sid);
    if (activeSessionId === sid) newChat();
    reloadSessions();
  };

  /* ─────────────────────────── RENDER ──────────────────────────────────── */
  return (
    <div
      className="relative flex h-[calc(100dvh-9rem)] overflow-hidden rounded-2xl border border-white/[0.08] md:h-[calc(100vh-7rem)]"
      style={{
        background: "#090b13",
        boxShadow: "0 0 0 1px rgba(79,126,248,0.07), 0 32px 80px rgba(2,4,18,0.6)",
      }}
    >
      {/* ════ LEFT PANEL ════════════════════════════════════════════════════ */}
      {showSidebar && <button className="absolute inset-0 z-10 bg-black/60 md:hidden" onClick={() => setShowSidebar(false)} aria-label="Close chat history" />}
      <div
        className={cn("absolute inset-y-0 left-0 z-20 flex w-[86%] max-w-72 shrink-0 flex-col border-r border-white/[0.07] transition-transform duration-200 md:relative md:z-auto md:w-72 md:translate-x-0", showSidebar ? "translate-x-0" : "-translate-x-full")}
        style={{ background: "#0c0e18" }}
      >
        {/* Back */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-white/[0.06]">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-xs text-white/35 hover:text-white transition-colors group"
          >
            <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
            All Personas
          </button>
          <button onClick={() => setShowSidebar(false)} className="rounded-lg p-1.5 text-white/30 md:hidden" aria-label="Close chat history"><X className="h-4 w-4" /></button>
        </div>

        {/* Persona card */}
        <div className="px-4 py-4 border-b border-white/[0.06]">
          <div className="flex items-start gap-3">
            <div className="w-14 h-14 rounded-2xl border border-white/10 overflow-hidden bg-white/[0.05] shrink-0">
              {persona.image_url ? (
                isSvg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={persona.image_url} alt={persona.name} className="w-full h-full object-cover" />
                ) : (
                  <Image src={persona.image_url} alt={persona.name} width={56} height={56} className="w-full h-full object-cover" unoptimized />
                )
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <User className="w-6 h-6 text-white/20" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <p className="text-sm font-bold text-white truncate">{persona.name}</p>
                {persona.type === "FAMOUS" && <Star className="w-3 h-3 text-white/30 shrink-0" />}
              </div>
              {persona.famous_field && (
                <p className="text-[11px] text-white/35 truncate">{persona.famous_field}</p>
              )}
              <div className="flex items-center gap-1 mt-1.5">
                <BookOpen className="w-3 h-3 text-[#fda4af]/50 shrink-0" />
                <p className="text-[10px] text-[#fda4af]/50 truncate">{persona.teaching_style}</p>
              </div>
            </div>
          </div>
          {/* Traits */}
          <div className="flex flex-wrap gap-1 mt-3">
            {persona.traits.slice(0, 3).map((t) => (
              <span key={t} className="text-[9px] px-2 py-0.5 rounded-full font-medium"
                style={{ border: "1px solid rgba(79,126,248,0.18)", background: "rgba(79,126,248,0.07)", color: "rgba(107,147,255,0.70)" }}>
                {t}
              </span>
            ))}
          </div>
        </div>

        {/* Session history header */}
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <div className="flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-white/20" />
            <span className="text-[10px] font-semibold text-white/25 uppercase tracking-widest">Chats</span>
          </div>
          <button
            onClick={newChat}
            className="flex items-center gap-1 text-[10px] text-white/30 hover:text-white border border-white/10 hover:border-white/20 rounded-lg px-2 py-1 transition-all"
          >
            <Plus className="w-3 h-3" /> New
          </button>
        </div>

        {/* Session list */}
        <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5 scrollbar-hide">
          {storedSessions.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-[10px] text-white/15">No chats yet</p>
            </div>
          ) : (
            storedSessions.map((s) => {
              const isActive = s.sessionId === activeSessionId;
              const lastMsg = [...s.messages].reverse().find((m) => m.role === "assistant");
              const preview = lastMsg?.content.slice(0, 50) ?? s.topic ?? "No messages";
              return (
                <div
                  key={s.sessionId}
                  role="button"
                  tabIndex={0}
                  onClick={() => loadStoredSession(s)}
                  onKeyDown={(e) => e.key === "Enter" && loadStoredSession(s)}
                  onMouseEnter={() => setHoveredSid(s.sessionId)}
                  onMouseLeave={() => setHoveredSid(null)}
                  className={cn(
                    "w-full text-left rounded-xl px-3 py-2.5 transition-all duration-150 relative group cursor-pointer select-none",
                    isActive
                      ? "bg-[#f43f5e]/15 border border-[#f43f5e]/30"
                      : "border border-transparent hover:bg-white/[0.04] hover:border-white/[0.07]"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className={cn("text-[11px] font-medium truncate", isActive ? "text-white" : "text-white/55")}>
                        {s.topic || "General chat"}
                      </p>
                      <p className="text-[10px] text-white/20 truncate mt-0.5 leading-relaxed">
                        {preview}{preview.length === 50 ? "…" : ""}
                      </p>
                    </div>
                    <span className="text-[9px] text-white/15 shrink-0 flex items-center gap-0.5 mt-0.5">
                      <Clock className="w-2.5 h-2.5" />{timeAgo(s.updatedAt)}
                    </span>
                  </div>
                  {hoveredSid === s.sessionId && !isActive && (
                    <button
                      onClick={(e) => deleteStored(e, s.sessionId)}
                      className="absolute top-1.5 right-1.5 p-1 rounded text-white/15 hover:text-red-400/70 hover:bg-red-500/10 transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ════ RIGHT PANEL: CHAT ══════════════════════════════════════════════ */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Chat header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06] shrink-0"
          style={{ background: "rgba(255,255,255,0.015)" }}>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowSidebar(true)} className="rounded-lg border border-white/10 p-2 text-white/40 md:hidden" aria-label="Open chat history"><Menu className="h-4 w-4" /></button>
            <div className="w-8 h-8 rounded-xl border border-white/10 overflow-hidden bg-white/[0.05]">
              {persona.image_url ? (
                isSvg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={persona.image_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Image src={persona.image_url} alt="" width={32} height={32} className="w-full h-full object-cover" unoptimized />
                )
              ) : <User className="w-4 h-4 text-white/30 m-auto mt-1.5" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-white">{persona.name}</p>
              <p className="text-[10px] text-white/30">
                {session?.topic ? `Discussing: ${session.topic}` : persona.teaching_style}
              </p>
            </div>
          </div>
          <button
            onClick={newChat}
            className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white border border-white/10 hover:border-white/20 rounded-xl px-3 py-1.5 transition-all"
            title="Start new chat"
          >
            <RotateCcw className="w-3 h-3" /> New chat
          </button>
        </div>

        {/* ── Topic setup ── */}
        {!topicSet ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 gap-6">
            {initializing ? (
              <div className="text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-white/20 mx-auto" />
                <p className="text-white/35 text-sm">Waking up {persona.name}…</p>
              </div>
            ) : (
              <>
                <div className="text-center">
                  <p className="text-lg font-semibold text-white">What would you like to explore?</p>
                  <p className="text-white/35 text-sm mt-1">Set a topic, or dive right in — {persona.name} is ready.</p>
                </div>
                <div className="w-full max-w-md space-y-3">
                  {error && (
                    <p className="text-xs text-red-300/80 rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2">{error}</p>
                  )}
                  <input
                    className="input-field text-sm"
                    placeholder={`Topic for ${persona.name} (optional)`}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && startSession()}
                    autoFocus
                  />
                  <div className="space-y-1.5">
                    <p className="text-[10px] text-white/25 uppercase tracking-widest">Quick starts</p>
                    {TOPIC_SUGGESTIONS.map((s) => (
                      <button key={s} onClick={() => { setTopic(s); startSession(s); }}
                        className="w-full text-left text-xs px-3 py-2.5 rounded-xl flex items-center gap-2 transition-all"
                        style={{ border: "1px solid rgba(79,126,248,0.15)", background: "rgba(79,126,248,0.05)", color: "rgba(200,208,240,0.50)" }}
                        onMouseEnter={(e) => { Object.assign((e.currentTarget as HTMLElement).style, { borderColor: "rgba(79,126,248,0.40)", background: "rgba(79,126,248,0.12)", color: "rgba(107,147,255,0.90)" }); }}
                        onMouseLeave={(e) => { Object.assign((e.currentTarget as HTMLElement).style, { borderColor: "rgba(79,126,248,0.15)", background: "rgba(79,126,248,0.05)", color: "rgba(200,208,240,0.50)" }); }}
                      >
                        <Lightbulb className="h-3 w-3 shrink-0 text-[#fda4af]" />
                        {s}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => startSession()} className="btn-primary w-full justify-center py-2.5 text-sm">
                    Start Conversation
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {/* ── Messages ── */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 scroll-smooth">
              {session?.messages.map((msg, i) => (
                <div key={i} className={cn("flex gap-3", msg.role === "user" && "flex-row-reverse")}>
                  {msg.role === "assistant" ? (
                    <div className="w-7 h-7 rounded-xl border border-white/10 overflow-hidden bg-white/[0.05] shrink-0 mt-0.5">
                      {persona.image_url ? (
                        isSvg
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={persona.image_url} alt="" className="w-full h-full object-cover" />
                          : <Image src={persona.image_url} alt="" width={28} height={28} className="w-full h-full object-cover" unoptimized />
                      ) : <User className="w-3.5 h-3.5 text-white/30 m-auto mt-1.5" />}
                    </div>
                  ) : (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#fb7185]/25 bg-[#f43f5e]/12">
                      <User className="h-3.5 w-3.5 text-[#fda4af]" />
                    </div>
                  )}
                  <div className={cn(
                    "max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                    msg.role === "assistant" ? "rounded-tl-sm" : "rounded-tr-sm text-white"
                  )} style={msg.role === "assistant" ? {
                    background: "rgba(18,21,36,0.95)",
                    border: "1px solid rgba(79,126,248,0.13)",
                    color: "rgba(220,224,248,0.78)",
                  } : {
                    background: "linear-gradient(135deg, #f43f5e 0%, #be123c 100%)",
                    boxShadow: "0 4px 16px rgba(79,126,248,0.28)",
                  }}>
                    {msg.content.split("\n").map((line, j) => (
                      <span key={j}>{line}{j < msg.content.split("\n").length - 1 && <br />}</span>
                    ))}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-xl border border-white/10 overflow-hidden bg-white/[0.05] shrink-0">
                    {persona.image_url && (isSvg
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={persona.image_url} alt="" className="w-full h-full object-cover" />
                      : <Image src={persona.image_url} alt="" width={28} height={28} className="w-full h-full object-cover" unoptimized />
                    )}
                  </div>
                  <div className="bg-white/[0.04] border border-white/[0.07] rounded-2xl rounded-tl-sm px-4 py-3">
                    <div className="flex gap-1 items-center h-4">
                      {[0, 1, 2].map((j) => (
                        <div key={j} className="w-1.5 h-1.5 rounded-full bg-white/25 animate-bounce"
                          style={{ animationDelay: `${j * 0.15}s` }} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* ── Input ── */}
            <div className="px-5 pb-5 pt-3 border-t border-white/[0.06] shrink-0">
              <div className="flex gap-2.5 items-end">
                <textarea
                  ref={inputRef}
                  className="input-field text-sm resize-none min-h-[42px] max-h-[120px] py-2.5 leading-relaxed flex-1"
                  placeholder={`Ask ${persona.name} anything…`}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
                  }}
                  onKeyDown={handleKeyDown}
                  disabled={sending}
                  rows={1}
                />
                {sending ? (
                  <button
                    onClick={handleCancel}
                    title="Stop response"
                    className="shrink-0 w-[42px] h-[42px] p-0 flex items-center justify-center rounded-xl border border-red-500/40 bg-red-500/15 text-red-400 hover:bg-red-500/25 transition-all"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    onClick={handleSend}
                    disabled={!input.trim()}
                    className="btn-primary shrink-0 w-[42px] h-[42px] p-0 justify-center rounded-xl disabled:opacity-30"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-white/15 text-center mt-2">
                {sending ? "Responding\u2026 click \u25a0 to stop and edit" : "Enter to send \u00b7 Shift+Enter for new line"}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
