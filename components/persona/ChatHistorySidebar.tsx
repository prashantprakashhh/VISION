"use client";

import { useState, useEffect, useCallback } from "react";
import { MessageSquare, Trash2, Clock, Plus } from "lucide-react";
import { getAllSessions, removeSession, type StoredChatSession } from "@/lib/chat-history";
import Image from "next/image";
import { cn } from "@/lib/utils";

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

interface Props {
  onSessionClick: (session: StoredChatSession) => void;
  onNewChat: () => void;
  refreshToken?: number;
}

export function ChatHistorySidebar({ onSessionClick, onNewChat, refreshToken }: Props) {
  const [sessions, setSessions] = useState<StoredChatSession[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const reload = useCallback(() => setSessions(getAllSessions()), []);

  useEffect(() => {
    reload();
  }, [reload, refreshToken]);

  function handleDelete(e: React.MouseEvent, sessionId: string) {
    e.stopPropagation();
    removeSession(sessionId);
    setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
  }

  // Group sessions by date bucket
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  function bucket(iso: string): string {
    const d = new Date(iso);
    if (d >= today) return "Today";
    if (d >= yesterday) return "Yesterday";
    if (d >= weekAgo) return "This week";
    return "Older";
  }

  const grouped: Record<string, StoredChatSession[]> = {};
  for (const s of sessions) {
    const b = bucket(s.updatedAt);
    (grouped[b] ??= []).push(s);
  }
  const ORDER = ["Today", "Yesterday", "This week", "Older"];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-white/30" />
          <span className="text-xs font-semibold text-white/40 uppercase tracking-widest">Chat History</span>
        </div>
        <button
          onClick={onNewChat}
          className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-medium text-white/40 hover:text-white hover:border-white/20 transition-all"
        >
          <Plus className="w-3 h-3" /> New
        </button>
      </div>

      {/* Session list */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-0.5 scrollbar-hide">
        {sessions.length === 0 ? (
          <div className="text-center py-12">
            <MessageSquare className="w-8 h-8 text-white/10 mx-auto mb-3" />
            <p className="text-xs text-white/25">No chats yet</p>
            <p className="text-[10px] text-white/15 mt-1">Start a conversation with a persona</p>
          </div>
        ) : (
          ORDER.map((label) => {
            const group = grouped[label];
            if (!group?.length) return null;
            return (
              <div key={label}>
                <p className="text-[10px] font-semibold text-white/20 uppercase tracking-widest mb-2 px-1">
                  {label}
                </p>
                <div className="space-y-1">
                  {group.map((s) => {
                    const isSvg = s.personaImage?.includes("dicebear") || s.personaImage?.endsWith(".svg");
                    const lastMsg = [...s.messages].reverse().find((m) => m.role === "assistant");
                    const preview = lastMsg?.content.slice(0, 55) ?? s.topic ?? "No messages yet";
                    return (
                      <button
                        key={s.sessionId}
                        onClick={() => onSessionClick(s)}
                        onMouseEnter={() => setHoveredId(s.sessionId)}
                        onMouseLeave={() => setHoveredId(null)}
                        className={cn(
                          "w-full text-left rounded-xl px-3 py-2.5 transition-all duration-150 group relative",
                          "border border-transparent hover:border-white/[0.08] hover:bg-white/[0.04]"
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          {/* Avatar */}
                          <div className="w-7 h-7 rounded-lg border border-white/10 overflow-hidden bg-white/[0.05] shrink-0 mt-0.5">
                            {s.personaImage ? (
                              isSvg ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={s.personaImage} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <Image src={s.personaImage} alt="" width={28} height={28} className="w-full h-full object-cover" unoptimized />
                              )
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-white/30 font-bold">
                                {s.personaName[0]}
                              </div>
                            )}
                          </div>

                          {/* Text */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-[11px] font-semibold text-white/70 truncate">{s.personaName}</p>
                              <span className="text-[9px] text-white/20 shrink-0 flex items-center gap-0.5">
                                <Clock className="w-2.5 h-2.5" />
                                {timeAgo(s.updatedAt)}
                              </span>
                            </div>
                            {s.topic && (
                              <p className="text-[10px] text-[#fda4af]/60 truncate">{s.topic}</p>
                            )}
                            <p className="text-[10px] text-white/25 truncate mt-0.5 leading-relaxed">
                              {preview}{preview.length === 55 ? "…" : ""}
                            </p>
                          </div>
                        </div>

                        {/* Delete btn */}
                        {hoveredId === s.sessionId && (
                          <button
                            onClick={(e) => handleDelete(e, s.sessionId)}
                            className="absolute top-2 right-2 p-1 rounded-md text-white/20 hover:text-red-400/70 hover:bg-red-500/10 transition-all"
                            title="Remove from history"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
