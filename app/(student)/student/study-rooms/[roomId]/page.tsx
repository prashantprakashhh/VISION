"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowUp, Bot, Copy, Hash, Loader2, Lock, LogOut,
  MessageSquare, PanelRightClose, PanelRightOpen, Reply, Search, Sparkles, Users, X,
} from "lucide-react";
import { toast } from "sonner";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { Markdown } from "@/components/ui/Markdown";
import { cn } from "@/lib/utils";

interface Member { id: string; name: string; is_online: boolean; }
interface Message {
  id: string; room_id: string; user_id: string; user_name: string; content: string;
  type: string; metadata: Record<string, string> | null; created_at: string;
}
interface RoomDetail {
  id: string; name: string; description: string | null; exam_type: string;
  subject: string | null; max_members: number; is_public: boolean; status: string;
  created_by_id: string; created_at: string; member_count: number; is_member: boolean;
  members: Member[]; messages: Message[];
}

const MAX_LENGTH = 4000;
const GROUP_WINDOW_MS = 300_000;

export default function StudyRoomChat() {
  const { roomId } = useParams<{ roomId: string }>();
  const router = useRouter();
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [lastMsgId, setLastMsgId] = useState<string | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [showMembers, setShowMembers] = useState(true);
  const [membersDrawer, setMembersDrawer] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch(`/api/study-rooms/${roomId}`, { cache: "no-store" });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) throw new Error(data?.detail || data?.error || "Room unavailable");
        if (!data.is_member) {
          toast.error("Join this room before entering");
          router.replace("/student/study-rooms");
          return;
        }
        if (!active) return;
        setRoom(data);
        setMessages(data.messages);
        setLastMsgId(data.messages.at(-1)?.id ?? null);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Room unavailable");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [roomId, router, reloadKey]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
  }, [messages, aiThinking]);

  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, [input]);

  const pollMessages = useCallback(async () => {
    try {
      const query = lastMsgId ? `?after=${lastMsgId}&limit=50` : "?limit=50";
      const response = await fetch(`/api/study-rooms/${roomId}/messages${query}`);
      if (!response.ok) return;
      const incoming: Message[] = await response.json();
      if (!incoming.length) return;
      setMessages((current) => {
        const known = new Set(current.map((message) => message.id));
        return [...current, ...incoming.filter((message) => !known.has(message.id))];
      });
      setLastMsgId(incoming.at(-1)?.id ?? null);
    } catch { /* polling resumes on the next interval */ }
  }, [lastMsgId, roomId]);

  useEffect(() => {
    const interval = window.setInterval(() => void pollMessages(), 3000);
    return () => window.clearInterval(interval);
  }, [pollMessages]);

  const filteredMessages = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return messages;
    return messages.filter((message) => message.content.toLowerCase().includes(query) || message.user_name.toLowerCase().includes(query));
  }, [messages, searchQuery]);

  async function handleSend() {
    const content = input.trim();
    if (!content || sending) return;
    setInput("");
    setSending(true);
    const isAIQuery = /^(@ai|\/ask)\b/i.test(content);
    const question = isAIQuery ? content.replace(/^(@ai|\/ask)\s*/i, "") : content;
    try {
      const response = await fetch(`/api/study-rooms/${roomId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, type: isAIQuery ? "question" : "text" }),
      });
      const message = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(message.detail || message.error || "Message failed");
      setMessages((current) => [...current, message]);
      setLastMsgId(message.id);

      if (isAIQuery && question) {
        setAiThinking(true);
        const aiResponse = await fetch(`/api/study-rooms/${roomId}/ask`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question }),
        });
        const aiData = await aiResponse.json().catch(() => ({}));
        if (!aiResponse.ok) throw new Error(aiData.error || "AI tutor could not respond");
        if (aiData.message) {
          setMessages((current) => current.some((item) => item.id === aiData.message.id) ? current : [...current, aiData.message]);
          setLastMsgId(aiData.message.id);
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Message failed");
      if (!isAIQuery) setInput(content);
    } finally {
      setSending(false);
      setAiThinking(false);
      inputRef.current?.focus();
    }
  }

  async function handleLeave() {
    if (!window.confirm(`Leave ${room?.name}?`)) return;
    const response = await fetch(`/api/study-rooms/${roomId}/leave`, { method: "POST" });
    if (!response.ok) return toast.error("Could not leave this room");
    toast.success("You left the room");
    router.push("/student/study-rooms");
  }

  function mention(name: string) {
    setInput((current) => `${current}${current ? " " : ""}@${name.replace(/\s+/g, "")} `);
    setMembersDrawer(false);
    inputRef.current?.focus();
  }

  function askAI() {
    setInput((current) => (/^(@ai|\/ask)\b/i.test(current) ? current : `@ai ${current}`));
    inputRef.current?.focus();
  }

  function closeSearch() {
    setShowSearch(false);
    setSearchQuery("");
  }

  if (loading) return <RoomLoading />;
  if (!room) return <RoomUnavailable onRetry={() => { setLoading(true); setReloadKey((key) => key + 1); }} />;

  const examName = EXAM_CATALOG[room.exam_type]?.name || room.exam_type;
  const onlineMembers = room.members.filter((member) => member.is_online);
  const offlineMembers = room.members.filter((member) => !member.is_online);
  const busy = sending || aiThinking;

  const memberPanel = (onClose: () => void) => (
    <MemberPanel
      room={room}
      online={onlineMembers}
      offline={offlineMembers}
      onMention={mention}
      onClose={onClose}
      onLeave={() => void handleLeave()}
    />
  );

  return (
    <div
      className={cn(
        "card-surface grid h-[calc(100dvh-12rem)] min-h-[26rem] overflow-hidden md:h-[calc(100dvh-9.5rem)] md:min-h-[34rem]",
        showMembers ? "lg:grid-cols-[minmax(0,1fr)_17rem]" : "lg:grid-cols-1",
      )}
    >
      <main className="flex min-h-0 min-w-0 flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b border-line px-3 py-3 sm:px-5">
          <Link
            href="/student/study-rooms"
            aria-label="Back to study rooms"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-surface-3 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="icon-box hidden shrink-0 p-2 sm:inline-flex">
            {room.is_public ? <Hash className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-sm font-semibold text-white sm:text-base">{room.name}</h1>
              {!room.is_public && <span className="badge hidden sm:inline-flex">Private</span>}
            </div>
            <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-neutral-500">
              {onlineMembers.length > 0 && <span className="room-live-dot" aria-hidden="true" />}
              <span className="truncate">
                {onlineMembers.length > 0 ? `${onlineMembers.length} online · ` : ""}{examName}{room.subject ? ` · ${room.subject}` : ""}
              </span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <IconButton label={showSearch ? "Close search" : "Search messages"} active={showSearch} onClick={() => (showSearch ? closeSearch() : setShowSearch(true))}>
              <Search className="h-4 w-4" />
            </IconButton>
            <IconButton label="Show members" className="lg:hidden" onClick={() => setMembersDrawer(true)}>
              <Users className="h-4 w-4" />
              <span className="tabular ml-1 text-xs">{room.members.length}</span>
            </IconButton>
            <IconButton label={showMembers ? "Hide members" : "Show members"} className="hidden lg:flex" active={showMembers} onClick={() => setShowMembers((value) => !value)}>
              {showMembers ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            </IconButton>
            <button type="button" onClick={() => void handleLeave()} className="btn-danger ml-1 hidden min-h-0 px-3 py-1.5 text-xs sm:inline-flex">
              <LogOut className="h-3.5 w-3.5" /> Leave
            </button>
          </div>
        </header>

        {showSearch && (
          <div className="flex shrink-0 items-center gap-3 border-b border-line bg-canvas-raised px-3 py-2.5 animate-fade-in sm:px-5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
              <input
                autoFocus
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Escape") closeSearch(); }}
                placeholder="Search messages or people"
                aria-label="Search messages"
                className="input-field min-h-9 py-1.5 pl-8 text-sm"
              />
            </div>
            {searchQuery.trim() && (
              <span className="tabular shrink-0 text-xs text-neutral-500">
                {filteredMessages.length} {filteredMessages.length === 1 ? "result" : "results"}
              </span>
            )}
          </div>
        )}

        <div ref={scrollRef} className="room-scroll min-h-0 flex-1 overflow-y-auto py-4" aria-live="polite">
          {messages.length === 0 ? (
            <EmptyConversation room={room} examName={examName} onAsk={askAI} />
          ) : filteredMessages.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="icon-box"><Search className="h-5 w-5" /></span>
              <p className="mt-4 text-sm font-semibold text-white">No messages match &ldquo;{searchQuery}&rdquo;</p>
              <button type="button" onClick={closeSearch} className="btn-ghost mt-4 min-h-0 py-1.5 text-xs">Clear search</button>
            </div>
          ) : (
            filteredMessages.map((message, index) => {
              const previous = filteredMessages[index - 1];
              const newDay = !previous || dayKey(previous.created_at) !== dayKey(message.created_at);
              const grouped = !newDay && !!previous
                && previous.user_id === message.user_id
                && previous.type !== "system"
                && Date.parse(message.created_at) - Date.parse(previous.created_at) < GROUP_WINDOW_MS;
              return (
                <Fragment key={message.id}>
                  {newDay && <DayDivider value={message.created_at} />}
                  <ChatMessage
                    message={message}
                    grouped={grouped}
                    isOwner={message.user_id === room.created_by_id}
                    onReply={() => mention(message.user_name)}
                  />
                </Fragment>
              );
            })
          )}
          {aiThinking && <AIThinking />}
        </div>

        <div className="shrink-0 border-t border-line px-3 pb-3 pt-3 sm:px-5 sm:pb-4">
          <div className="relative">
            {input.startsWith("/") && !input.toLowerCase().startsWith("/ask ") && (
              <div className="room-modal-enter absolute inset-x-0 bottom-full z-10 mb-2 overflow-hidden rounded-xl border border-line-strong bg-surface-2 shadow-2xl">
                <button
                  type="button"
                  onClick={() => { setInput("/ask "); inputRef.current?.focus(); }}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-surface-3"
                >
                  <span className="icon-box p-1.5"><Bot className="h-4 w-4" /></span>
                  <span>
                    <span className="block font-mono text-xs font-semibold text-white">/ask</span>
                    <span className="block text-xs text-neutral-500">Ask the AI tutor a question</span>
                  </span>
                </button>
              </div>
            )}
            <div className="room-composer">
              <label htmlFor="room-composer" className="sr-only">Message {room.name}</label>
              <textarea
                id="room-composer"
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void handleSend();
                  }
                }}
                disabled={busy}
                rows={1}
                maxLength={MAX_LENGTH}
                placeholder={`Message ${room.name}`}
                className="block max-h-40 min-h-[2.75rem] w-full resize-none bg-transparent px-3.5 pb-1 pt-3 text-sm leading-5 text-neutral-100 outline-none placeholder:text-neutral-600 disabled:opacity-60"
              />
              <div className="flex items-center gap-2 px-2 pb-2">
                <button
                  type="button"
                  onClick={askAI}
                  disabled={busy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-neutral-400 transition hover:bg-surface-3 hover:text-white disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5 text-brand-ink" /> Ask AI tutor
                </button>
                <span className="hidden text-[11px] text-neutral-600 md:inline">
                  {aiThinking ? "AI tutor is responding…" : "Enter to send · Shift + Enter for a new line"}
                </span>
                <span className={cn("tabular ml-auto text-[11px] text-neutral-600", input.length > MAX_LENGTH - 400 && "text-brand-ink")}>
                  {input.length > MAX_LENGTH - 1000 ? `${input.length}/${MAX_LENGTH}` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={busy || !input.trim()}
                  aria-label="Send message"
                  className="btn-primary h-8 min-h-0 w-8 shrink-0 p-0"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {showMembers && (
        <aside className="hidden min-h-0 border-l border-line bg-canvas-raised lg:flex lg:flex-col">
          {memberPanel(() => setShowMembers(false))}
        </aside>
      )}

      {membersDrawer && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Room members">
          <button type="button" aria-label="Close members" className="absolute inset-0 bg-black/70 animate-fade-in" onClick={() => setMembersDrawer(false)} />
          <aside className="room-drawer-enter absolute inset-y-0 right-0 flex w-[min(20rem,88vw)] flex-col border-l border-line-strong bg-surface shadow-2xl">
            {memberPanel(() => setMembersDrawer(false))}
          </aside>
        </div>
      )}
    </div>
  );
}

function EmptyConversation({ room, examName, onAsk }: { room: RoomDetail; examName: string; onAsk: () => void }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center animate-fade-up">
      <span className="icon-box"><MessageSquare className="h-5 w-5" /></span>
      <h2 className="mt-4 text-base font-semibold text-white">Start the conversation</h2>
      <p className="mt-1.5 max-w-sm text-sm text-neutral-400">
        {room.description || `Share a doubt, a resource or a plan for ${examName}. Mention @ai to bring in the tutor.`}
      </p>
      <button type="button" onClick={onAsk} className="btn-ghost mt-5">
        <Sparkles className="h-4 w-4 text-brand-ink" /> Ask the AI tutor
      </button>
    </div>
  );
}

function DayDivider({ value }: { value: string }) {
  return (
    <div className="my-4 flex items-center gap-3 px-4 sm:px-5" role="separator">
      <div className="h-px flex-1 bg-line" />
      <span className="eyebrow text-[10px]">{formatDay(value)}</span>
      <div className="h-px flex-1 bg-line" />
    </div>
  );
}

function ChatMessage({ message, grouped, isOwner, onReply }: { message: Message; grouped: boolean; isOwner: boolean; onReply: () => void }) {
  const isAI = message.type === "ai";
  const isQuestion = message.type === "question";

  if (message.type === "system") {
    return (
      <div className="flex items-center justify-center gap-2 px-4 py-2 text-xs text-neutral-500">
        <span>{message.content.replace(/\*\*/g, "")}</span>
        <time dateTime={message.created_at} className="tabular text-neutral-600">{formatTime(message.created_at)}</time>
      </div>
    );
  }

  return (
    <article className={cn("room-msg group relative flex gap-3 px-4 sm:px-5", grouped ? "py-0.5" : "mt-2 py-1.5")}>
      <div className="w-8 shrink-0">
        {grouped ? (
          <time dateTime={message.created_at} className="tabular block pt-0.5 text-right text-[10px] leading-5 text-neutral-600 opacity-0 transition group-hover:opacity-100">
            {formatTime(message.created_at)}
          </time>
        ) : (
          <Avatar name={message.user_name} ai={isAI} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        {!grouped && (
          <div className="mb-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-white">{isAI ? "AI Tutor" : message.user_name}</span>
            {isAI && <span className="badge badge-red py-0 text-[10px]">AI</span>}
            {isOwner && !isAI && <span className="badge py-0 text-[10px]">Owner</span>}
            {isQuestion && <span className="badge badge-red py-0 text-[10px]">Question for AI</span>}
            <time dateTime={message.created_at} className="tabular text-[11px] text-neutral-600">{formatTime(message.created_at)}</time>
          </div>
        )}
        {isAI ? (
          <div className="card-accent mt-1 max-w-3xl rounded-xl border border-line bg-surface-2 px-4 py-3">
            <Markdown className="text-sm">{message.content}</Markdown>
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-neutral-200">{message.content}</p>
        )}
      </div>
      <div className="room-msg-actions absolute -top-3 right-4 flex overflow-hidden rounded-lg border border-line-strong bg-surface-2 shadow-xl">
        {!isAI && (
          <MessageAction label="Reply" onClick={onReply}><Reply className="h-3.5 w-3.5" /></MessageAction>
        )}
        <MessageAction
          label="Copy message"
          onClick={() => {
            void navigator.clipboard.writeText(message.content)
              .then(() => toast.success("Message copied"))
              .catch(() => toast.error("Could not copy message"));
          }}
        >
          <Copy className="h-3.5 w-3.5" />
        </MessageAction>
      </div>
    </article>
  );
}

function MemberPanel({ room, online, offline, onMention, onClose, onLeave }: {
  room: RoomDetail; online: Member[]; offline: Member[];
  onMention: (name: string) => void; onClose: () => void; onLeave: () => void;
}) {
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-3.5">
        <p className="eyebrow">Members</p>
        <span className="tabular text-xs text-neutral-500">{room.members.length}/{room.max_members}</span>
        <IconButton label="Close members" className="ml-auto" onClick={onClose}><X className="h-4 w-4" /></IconButton>
      </div>
      <div className="room-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3">
        <MemberGroup title="Online" members={online} createdById={room.created_by_id} onMention={onMention} />
        {offline.length > 0 && <MemberGroup title="Offline" members={offline} createdById={room.created_by_id} onMention={onMention} offline />}
        {room.description && (
          <div className="mx-2 mt-4 border-t border-line pt-4">
            <p className="eyebrow mb-2">About</p>
            <p className="text-xs leading-5 text-neutral-400">{room.description}</p>
          </div>
        )}
      </div>
      <div className="shrink-0 border-t border-line p-3">
        <button type="button" onClick={onLeave} className="btn-danger w-full text-xs">
          <LogOut className="h-3.5 w-3.5" /> Leave room
        </button>
      </div>
    </>
  );
}

function MemberGroup({ title, members, createdById, onMention, offline }: {
  title: string; members: Member[]; createdById: string; onMention: (name: string) => void; offline?: boolean;
}) {
  return (
    <div className="mb-4">
      <p className="mb-1 px-2 text-[11px] font-medium text-neutral-500">{title} · <span className="tabular">{members.length}</span></p>
      {members.length === 0 ? (
        <p className="px-2 py-1.5 text-xs text-neutral-600">No one right now</p>
      ) : (
        <ul className="space-y-0.5">
          {members.map((member) => (
            <li key={member.id}>
              <button
                type="button"
                onClick={() => onMention(member.name)}
                title={`Mention ${member.name}`}
                className={cn("flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-surface-3", offline && "opacity-60 hover:opacity-100")}
              >
                <Avatar name={member.name} online={member.is_online} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm text-neutral-200">{member.name}</span>
                {member.id === createdById && <span className="badge py-0 text-[10px]">Owner</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Avatar({ name, ai, online, size = "md" }: { name: string; ai?: boolean; online?: boolean; size?: "sm" | "md" }) {
  const initials = name.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "?";
  return (
    <span className="relative inline-flex shrink-0">
      <span
        className={cn(
          "flex items-center justify-center rounded-full border font-semibold",
          size === "sm" ? "h-7 w-7 text-[10px]" : "h-8 w-8 text-[11px]",
          ai ? "border-brand/40 bg-brand/10 text-brand-ink" : "border-line-strong bg-surface-3 text-neutral-200",
        )}
      >
        {ai ? <Bot className="h-4 w-4" /> : initials}
      </span>
      {online && <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-white" aria-label="Online" />}
    </span>
  );
}

function IconButton({ label, active, className, onClick, children }: { label: string; active?: boolean; className?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-neutral-400 transition hover:bg-surface-3 hover:text-white",
        active && "bg-surface-3 text-white",
        className,
      )}
    >
      {children}
    </button>
  );
}

function MessageAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="flex h-7 w-7 items-center justify-center text-neutral-400 transition hover:bg-surface-3 hover:text-white">
      {children}
    </button>
  );
}

function AIThinking() {
  return (
    <div className="mt-2 flex gap-3 px-4 py-1.5 animate-fade-in sm:px-5" role="status">
      <Avatar name="AI Tutor" ai />
      <div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-white">AI Tutor</span>
          <span className="badge badge-red py-0 text-[10px]">AI</span>
        </div>
        <div className="card-accent mt-1 inline-flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3">
          <span className="flex items-center gap-1" aria-hidden="true">
            <span className="room-typing-dot" /><span className="room-typing-dot" /><span className="room-typing-dot" />
          </span>
          <span className="text-xs text-neutral-400">Writing an answer</span>
        </div>
      </div>
    </div>
  );
}

function RoomLoading() {
  return (
    <div className="card-surface flex h-[calc(100dvh-12rem)] min-h-[26rem] flex-col overflow-hidden md:h-[calc(100dvh-9.5rem)] md:min-h-[34rem]" aria-busy="true" aria-label="Loading room">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <div className="skeleton h-8 w-8" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-3.5 w-40" />
          <div className="skeleton h-3 w-24" />
        </div>
      </div>
      <div className="flex-1 space-y-5 px-5 py-6">
        {[72, 48, 64, 40].map((width, index) => (
          <div key={index} className="flex gap-3">
            <div className="skeleton h-8 w-8 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3 w-28" />
              <div className="skeleton h-3" style={{ width: `${width}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-line p-4"><div className="skeleton h-20 w-full rounded-xl" /></div>
    </div>
  );
}

function RoomUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="card-surface flex flex-col items-center justify-center px-6 py-20 text-center">
      <span className="icon-box"><X className="h-5 w-5" /></span>
      <h2 className="mt-4 text-base font-semibold text-white">This room is unavailable</h2>
      <p className="mt-1.5 max-w-sm text-sm text-neutral-400">It may have been archived, or the connection dropped. Try again or pick another room.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onRetry} className="btn-ghost">Try again</button>
        <Link href="/student/study-rooms" className="btn-primary">Back to study rooms</Link>
      </div>
    </div>
  );
}

function dayKey(value: string) {
  return new Date(value).toDateString();
}

function formatDay(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: date.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
