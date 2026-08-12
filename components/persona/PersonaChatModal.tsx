"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { X, Send, Loader2, User, BookOpen, Lightbulb, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Persona } from "@/app/(student)/student/persona/page";
import Image from "next/image";
import { upsertSession, type StoredChatSession } from "@/lib/chat-history";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

interface Session {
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
  "Explain a complex concept in simple terms",
  "Help me understand why this topic matters",
  "Quiz me on the fundamentals",
  "Share your biggest insight in your field",
  "What's your approach to problem-solving?",
];

interface Props {
  persona: Persona;
  onClose: () => void;
  initialSession?: StoredChatSession;
  onHistoryUpdate?: () => void;
}

export function PersonaChatModal({ persona, onClose, initialSession, onHistoryUpdate }: Props) {
  const [session, setSession] = useState<Session | null>(() =>
    initialSession
      ? {
          id: initialSession.sessionId,
          persona_id: initialSession.personaId,
          persona_name: initialSession.personaName,
          persona_image: initialSession.personaImage,
          topic: initialSession.topic,
          messages: initialSession.messages,
          created_at: initialSession.createdAt,
          updated_at: initialSession.updatedAt,
        }
      : null
  );
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [topic, setTopic] = useState(initialSession?.topic ?? "");
  const [topicSet, setTopicSet] = useState(!!initialSession);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const isSvg = persona.image_url?.includes("dicebear") || persona.image_url?.endsWith(".svg");

  /** Persist latest session state to localStorage. */
  const persistSession = useCallback((s: Session) => {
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
    onHistoryUpdate?.();
  }, [persona, onHistoryUpdate]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.messages]);

  // Start session when topic is set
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
        const s: Session = await res.json();
        setSession(s);
        setTopicSet(true);
        persistSession(s);
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || err.error || "Failed to start chat session");
      }
    } catch {
      setError("Failed to start chat session");
    } finally {
      setInitializing(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleSend = async () => {
    const msg = input.trim();
    if (!msg || sending || !session) return;

    // Optimistic update
    const newMsg: Message = { role: "user", content: msg };
    setSession((prev) => prev ? { ...prev, messages: [...prev.messages, newMsg] } : prev);
    setInput("");
    setSending(true);

    try {
      const res = await fetch(`/api/persona/${persona.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id, message: msg }),
      });

      if (res.ok) {
        const updated: Session = await res.json();
        setSession(updated);
        persistSession(updated);
      } else {
        const err = await res.json().catch(() => ({}));
        setSession((prev) => prev ? {
          ...prev,
          messages: [...prev.messages, { role: "assistant", content: err.detail || err.error || "I could not respond just now. Please try again." }],
        } : prev);
      }
    } catch {
      setSession((prev) => prev ? {
        ...prev,
        messages: [...prev.messages, { role: "assistant", content: "I could not respond just now. Please try again." }],
      } : prev);
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Trap focus
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-2xl border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{
          maxHeight: "85vh",
          height: "85vh",
          background: "#0a0c14",
          borderColor: "rgba(79,126,248,0.22)",
          boxShadow: "0 0 0 1px rgba(79,126,248,0.08), 0 40px 80px rgba(7,8,12,0.85)",
        }}
      >

        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/[0.07] shrink-0">
          <div className="w-9 h-9 rounded-xl border border-white/10 overflow-hidden bg-white/[0.05] shrink-0">
            {persona.image_url ? (
              isSvg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={persona.image_url} alt={persona.name} className="w-full h-full object-cover" />
              ) : (
                <Image src={persona.image_url} alt={persona.name} width={36} height={36} className="w-full h-full object-cover" unoptimized />
              )
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <User className="w-4 h-4 text-white/30" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white">{persona.name}</p>
            <p className="text-xs text-white/35 flex items-center gap-1.5">
              <BookOpen className="w-3 h-3" />
              {persona.teaching_style}
              {session?.topic && <><span className="opacity-30">·</span> {session.topic}</>}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => { setSession(null); setTopicSet(false); setTopic(""); setError(null); }}
              className="p-2 rounded-lg hover:bg-white/[0.07] text-white/30 hover:text-white/60 transition-all"
              title="New session"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/[0.07] text-white/30 hover:text-white/60 transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Topic setup screen */}
        {!topicSet ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 gap-6">
            {initializing ? (
              <div className="text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-white/30 mx-auto" />
                <p className="text-white/40 text-sm">Waking up {persona.name}...</p>
              </div>
            ) : (
              <>
                <div className="text-center">
                  <div className="text-4xl mb-3">🎓</div>
                  <p className="text-white font-semibold">What would you like to explore?</p>
                  <p className="text-white/40 text-sm mt-1">
                    Set a topic or jump right in — {persona.name} is ready
                  </p>
                </div>
                <div className="w-full max-w-sm space-y-3">
                  {error && (
                    <p className="text-xs text-red-300/80 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2">
                      {error}
                    </p>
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
                    <p className="text-xs text-white/30 uppercase tracking-wider">Quick starts</p>
                    {TOPIC_SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => { setTopic(s); startSession(s); }}
                        className="w-full text-left text-xs px-3 py-2.5 rounded-lg flex items-center gap-2 transition-all duration-200"
                        style={{
                          border: "1px solid rgba(79,126,248,0.15)",
                          background: "rgba(79,126,248,0.05)",
                          color: "rgba(200,208,240,0.50)",
                        }}
                        onMouseEnter={e => {
                          (e.currentTarget as HTMLElement).style.borderColor = "rgba(79,126,248,0.40)";
                          (e.currentTarget as HTMLElement).style.background = "rgba(79,126,248,0.12)";
                          (e.currentTarget as HTMLElement).style.color = "rgba(107,147,255,0.90)";
                        }}
                        onMouseLeave={e => {
                          (e.currentTarget as HTMLElement).style.borderColor = "rgba(79,126,248,0.15)";
                          (e.currentTarget as HTMLElement).style.background = "rgba(79,126,248,0.05)";
                          (e.currentTarget as HTMLElement).style.color = "rgba(200,208,240,0.50)";
                        }}
                      >
                        <Lightbulb className="h-3 w-3 shrink-0 text-[#fda4af]" />
                        {s}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => startSession()}
                    className="btn-primary w-full justify-center py-2.5 text-sm"
                  >
                    Start Conversation
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 scroll-smooth">
              {session?.messages.map((msg, i) => (
                <div key={i} className={cn("flex gap-3", msg.role === "user" && "flex-row-reverse")}>
                  {msg.role === "assistant" ? (
                    <div className="w-7 h-7 rounded-lg border border-white/10 overflow-hidden bg-white/[0.05] shrink-0 mt-0.5">
                      {persona.image_url ? (
                        isSvg ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={persona.image_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Image src={persona.image_url} alt="" width={28} height={28} className="w-full h-full object-cover" unoptimized />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <User className="w-3.5 h-3.5 text-white/30" />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#fb7185]/25 bg-[#f43f5e]/12">
                      <User className="h-3.5 w-3.5 text-[#fda4af]" />
                    </div>
                  )}
                  <div
                    className={cn("max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                      msg.role === "assistant" ? "rounded-tl-sm" : "rounded-tr-sm text-white"
                    )}
                    style={msg.role === "assistant" ? {
                      background: "rgba(20,23,32,0.95)",
                      border: "1px solid rgba(79,126,248,0.15)",
                      color: "rgba(220,224,248,0.75)",
                    } : {
                      background: "linear-gradient(135deg, #f43f5e 0%, #be123c 100%)",
                      boxShadow: "0 4px 16px rgba(79,126,248,0.30)",
                    }}
                  >
                    {msg.content.split("\n").map((line, j) => (
                      <span key={j}>{line}{j < msg.content.split("\n").length - 1 && <br />}</span>
                    ))}
                  </div>
                </div>
              ))}

              {/* Typing indicator */}
              {sending && (
                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-lg border border-white/10 overflow-hidden bg-white/[0.05] shrink-0">
                    {persona.image_url ? (
                      isSvg ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={persona.image_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Image src={persona.image_url} alt="" width={28} height={28} className="w-full h-full object-cover" unoptimized />
                      )
                    ) : null}
                  </div>
                  <div className="bg-white/[0.05] border border-white/[0.08] rounded-2xl rounded-tl-sm px-4 py-3">
                    <div className="flex gap-1 items-center h-4">
                      {[0, 1, 2].map((j) => (
                        <div
                          key={j}
                          className="w-1.5 h-1.5 rounded-full bg-white/30 animate-bounce"
                          style={{ animationDelay: `${j * 0.15}s` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="px-4 pb-4 pt-3 border-t border-white/[0.06] shrink-0">
              <div className="flex gap-2.5 items-end">
                <textarea
                  ref={inputRef}
                  className="input-field text-sm resize-none min-h-[42px] max-h-[120px] py-2.5 leading-relaxed"
                  placeholder={`Ask ${persona.name} anything...`}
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
                <button
                  onClick={handleSend}
                  disabled={sending || !input.trim()}
                  className="btn-primary shrink-0 w-[42px] h-[42px] p-0 justify-center rounded-xl disabled:opacity-30"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[10px] text-white/20 text-center mt-2">
                Enter to send · Shift+Enter for new line · Esc to close
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
