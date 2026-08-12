"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Activity, ArrowLeft, Bell, BellRing, Bot, ChevronDown,
  Clipboard, Compass, Gift, Hash, Headphones, HelpCircle,
  Laugh, Library, Loader2, Lock, LogOut, MessageSquareReply, Mic2, MoreHorizontal,
  Pin, Plus, Radio, Search, Send, Settings2, ShieldCheck, SmilePlus, Sparkles,
  Swords, Users, Volume2, X, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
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

const REACTIONS = ["🔥", "🧠", "⚡", "✅"];
const AVATAR_GRADIENTS = [
  "from-[#5865f2] to-[#7c3aed]", "from-[#eb459e] to-[#ed4245]",
  "from-[#23a559] to-[#0891b2]", "from-[#f0b232] to-[#f97316]",
];

export default function StudyRoomChat() {
  const { roomId } = useParams<{ roomId: string }>();
  const router = useRouter();
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [lastMsgId, setLastMsgId] = useState<string | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [showMembers, setShowMembers] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [voiceConnected, setVoiceConnected] = useState(false);
  const [notificationOn, setNotificationOn] = useState(true);
  const [reactions, setReactions] = useState<Record<string, Record<string, number>>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch(`/api/study-rooms/${roomId}`, { cache: "no-store" });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) throw new Error(data?.detail || data?.error || "Channel unavailable");
        if (!data.is_member) {
          toast.error("Join this channel before entering");
          router.replace("/student/study-rooms");
          return;
        }
        if (!active) return;
        setRoom(data);
        setMessages(data.messages);
        setLastMsgId(data.messages.at(-1)?.id ?? null);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Channel unavailable");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [roomId, router]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, aiThinking]);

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
    setEmojiOpen(false);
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
    if (!window.confirm(`Leave #${room?.name}?`)) return;
    const response = await fetch(`/api/study-rooms/${roomId}/leave`, { method: "POST" });
    if (!response.ok) return toast.error("Could not leave this channel");
    toast.success("You left the channel");
    router.push("/student/study-rooms");
  }

  function addReaction(messageId: string, emoji: string) {
    setReactions((current) => ({ ...current, [messageId]: { ...current[messageId], [emoji]: (current[messageId]?.[emoji] ?? 0) + 1 } }));
  }

  function mention(name: string) {
    setInput((current) => `${current}${current ? " " : ""}@${name.replace(/\s+/g, "")} `);
    inputRef.current?.focus();
  }

  if (loading) return <RoomLoading />;
  if (!room) return <RoomUnavailable />;

  const examName = EXAM_CATALOG[room.exam_type]?.name || room.exam_type;
  const onlineMembers = room.members.filter((member) => member.is_online);
  const offlineMembers = room.members.filter((member) => !member.is_online);

  return (
    <div className="discord-space relative -mx-2 -mt-3 overflow-hidden rounded-[22px] border border-white/10 shadow-[0_35px_120px_rgba(0,0,0,.68)] sm:-mx-3">
      <div className="discord-aurora" />
      <div className={cn("relative grid h-[calc(100dvh-8.5rem)] min-h-[650px] grid-cols-1 sm:grid-cols-[68px_minmax(0,1fr)] lg:grid-cols-[72px_240px_minmax(0,1fr)]", showMembers && "2xl:grid-cols-[72px_240px_minmax(0,1fr)_240px]") }>
        <RoomServerRail examName={examName} />
        <RoomChannelSidebar room={room} voiceConnected={voiceConnected} onVoice={() => setVoiceConnected((value) => !value)} onAI={() => { setInput("@ai "); inputRef.current?.focus(); }} />

        <main className="relative flex min-w-0 flex-col bg-[#17181f]/95">
          <header className="flex h-[58px] shrink-0 items-center gap-2 border-b border-black/30 bg-[#1c1d25]/95 px-3 shadow-[0_2px_12px_rgba(0,0,0,.3)] sm:px-4">
            <Hash className="h-5 w-5 shrink-0 text-[#949ba4]" />
            <div className="min-w-0"><h1 className="truncate text-sm font-black text-[#f2f3f5]">{room.name}</h1><p className="hidden truncate text-[11px] font-medium text-[#aeb3bd] md:block">{room.description || `${examName} focused study channel`}</p></div>
            <div className="ml-auto flex items-center gap-0.5">
              <HeaderButton title={notificationOn ? "Mute channel" : "Unmute channel"} onClick={() => { setNotificationOn((value) => !value); toast.success(notificationOn ? "Channel muted" : "Channel notifications enabled"); }}>{notificationOn ? <BellRing className="h-[18px] w-[18px]" /> : <Bell className="h-[18px] w-[18px]" />}</HeaderButton>
              <HeaderButton title="Pinned resources" onClick={() => toast("Pinned resources are coming next", { icon: "📌" })}><Pin className="h-[18px] w-[18px]" /></HeaderButton>
              <HeaderButton title="Member list" active={showMembers} onClick={() => setShowMembers((value) => !value)}><Users className="h-[18px] w-[18px]" /></HeaderButton>
              <div className={cn("relative overflow-hidden transition-all", showSearch ? "ml-1 w-44" : "w-8")}>
                {showSearch ? <><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#949ba4]" /><input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search" className="h-8 w-full rounded-md bg-[#0e0f14] pl-8 pr-7 text-xs text-white outline-none ring-1 ring-white/10 focus:ring-[#5865f2]" /><button onClick={() => { setShowSearch(false); setSearchQuery(""); }} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#949ba4] hover:text-white"><X className="h-3.5 w-3.5" /></button></> : <HeaderButton title="Search" onClick={() => setShowSearch(true)}><Search className="h-[18px] w-[18px]" /></HeaderButton>}
              </div>
              <HeaderButton title="Help" onClick={() => toast("Use @ai or /ask to summon the tutor", { icon: "💡" })}><HelpCircle className="h-[18px] w-[18px]" /></HeaderButton>
            </div>
          </header>

          {searchQuery && <div className="flex h-9 shrink-0 items-center border-b border-black/30 bg-[#111218] px-4 text-[11px] font-bold text-[#b5bac1]"><Search className="mr-2 h-3.5 w-3.5 text-[#8ea1e1]" />{filteredMessages.length} result{filteredMessages.length === 1 ? "" : "s"} for “{searchQuery}”</div>}

          <section className="discord-scrollbar min-h-0 flex-1 overflow-y-auto pb-3">
            <ChannelWelcome room={room} examName={examName} onAI={() => { setInput("@ai "); inputRef.current?.focus(); }} />
            <div className="my-5 flex items-center gap-3 px-4"><div className="h-px flex-1 bg-white/[0.07]" /><span className="text-[10px] font-black uppercase tracking-wider text-[#6f7480]">You&apos;re all caught up</span><div className="h-px flex-1 bg-white/[0.07]" /></div>
            {filteredMessages.map((message, index) => (
              <ChatMessage
                key={message.id}
                message={message}
                grouped={index > 0 && filteredMessages[index - 1].user_id === message.user_id && Date.parse(message.created_at) - Date.parse(filteredMessages[index - 1].created_at) < 300_000}
                reactions={reactions[message.id] ?? {}}
                onReact={(emoji) => addReaction(message.id, emoji)}
                onReply={() => mention(message.user_name)}
              />
            ))}
            {!filteredMessages.length && searchQuery && <div className="py-16 text-center"><Search className="mx-auto h-8 w-8 text-[#6f7480]" /><p className="mt-3 text-sm font-bold text-[#b5bac1]">Nothing found in this channel</p></div>}
            {aiThinking && <AIThinking />}
            <div ref={messagesEndRef} />
          </section>

          <div className="relative shrink-0 px-3 pb-3 sm:px-4 sm:pb-4">
            {emojiOpen && <div className="discord-modal-enter absolute bottom-[82px] right-4 z-20 grid grid-cols-6 gap-1 rounded-xl border border-white/10 bg-[#111218] p-2 shadow-2xl">{["😀", "😂", "🤯", "🔥", "💪", "🧠", "⚡", "✅", "🎯", "📚", "💡", "🚀"].map((emoji) => <button key={emoji} onClick={() => { setInput((current) => current + emoji); setEmojiOpen(false); inputRef.current?.focus(); }} className="flex h-9 w-9 items-center justify-center rounded-lg text-lg hover:bg-white/10">{emoji}</button>)}</div>}
            {input.startsWith("/") && <div className="discord-modal-enter absolute bottom-[82px] left-4 right-4 z-10 overflow-hidden rounded-xl border border-white/10 bg-[#111218] shadow-2xl"><button onClick={() => { setInput("/ask "); inputRef.current?.focus(); }} className="flex w-full items-center gap-3 p-3 text-left hover:bg-[#5865f2]"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#5865f2] text-white"><Bot className="h-4 w-4" /></div><div><p className="text-xs font-black text-white">/ask</p><p className="text-[10px] text-[#b5bac1]">Ask the channel AI tutor a question</p></div></button></div>}
            <div className="rounded-xl bg-[#272933] shadow-[inset_0_0_0_1px_rgba(255,255,255,.045)] transition focus-within:shadow-[inset_0_0_0_1px_rgba(88,101,242,.65),0_0_0_3px_rgba(88,101,242,.12)]">
              <div className="flex items-end">
                <button onClick={() => toast("File sharing is being wired up", { icon: "📎" })} className="mb-2.5 ml-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#b5bac1] text-[#272933] transition hover:bg-white" aria-label="Add attachment"><Plus className="h-4 w-4" /></button>
                <textarea ref={inputRef} value={input} onChange={(event) => { setInput(event.target.value); event.target.style.height = "auto"; event.target.style.height = `${Math.min(event.target.scrollHeight, 144)}px`; }} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void handleSend(); } }} disabled={sending || aiThinking} rows={1} maxLength={4000} placeholder={`Message #${room.name}`} className="max-h-36 min-h-[46px] flex-1 resize-none bg-transparent px-3 py-3.5 text-sm leading-5 text-[#f2f3f5] outline-none placeholder:text-[#8e9297] disabled:opacity-60" />
                <div className="mb-2 flex shrink-0 items-center pr-2"><ComposerButton title="Send a resource" onClick={() => toast("Resource uploads are coming next", { icon: "📚" })}><Gift className="h-5 w-5" /></ComposerButton><ComposerButton title="Ask AI tutor" onClick={() => { setInput("@ai "); inputRef.current?.focus(); }}><Sparkles className="h-5 w-5 text-[#c9cdfb]" /></ComposerButton><ComposerButton title="Emoji" onClick={() => setEmojiOpen((value) => !value)}><Laugh className="h-5 w-5" /></ComposerButton>{input.trim() && <button onClick={() => void handleSend()} disabled={sending || aiThinking} className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg bg-[#5865f2] text-white hover:bg-[#4752c4] disabled:opacity-50" aria-label="Send message">{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</button>}</div>
              </div>
              <div className="flex h-5 items-center px-4 text-[9px] font-bold text-[#6f7480]"><span>{aiThinking ? "AI Tutor is thinking…" : "Enter to send · Shift + Enter for a new line"}</span><span className={cn("ml-auto", input.length > 3600 && "text-amber-400", input.length > 3900 && "text-red-400")}>{input.length ? `${input.length}/4000` : ""}</span></div>
            </div>
          </div>
        </main>

        {showMembers && <MemberPanel room={room} online={onlineMembers} offline={offlineMembers} onMention={mention} onClose={() => setShowMembers(false)} onLeave={() => void handleLeave()} />}
      </div>
    </div>
  );
}

function RoomServerRail({ examName }: { examName: string }) {
  return <aside className="hidden min-h-0 flex-col items-center gap-2 border-r border-black/40 bg-[#0d0e12] py-3 sm:flex"><Link href="/student/study-rooms" className="server-orb group bg-[linear-gradient(145deg,#5865f2,#7c3aed)]" data-tooltip="Discover"><Compass className="h-6 w-6" /></Link><div className="h-px w-8 bg-white/10" /><div className="server-orb server-orb-active group bg-gradient-to-br from-[#eb459e] to-[#7c3aed]" data-tooltip={examName}><span className="text-[11px] font-black">{examName.split(" ").map((part) => part[0]).join("").slice(0, 3)}</span><span className="server-pill" /></div>{["PHY", "CHE", "BIO"].map((label, index) => <button key={label} className={cn("server-orb group bg-[#1e2028] text-[9px] font-black text-[#b5bac1] hover:rounded-2xl hover:text-white", index === 0 && "hover:bg-cyan-600", index === 1 && "hover:bg-emerald-600", index === 2 && "hover:bg-orange-600")} data-tooltip={label}>{label}</button>)}<div className="mt-auto"><Link href="/student/dashboard" className="server-orb group bg-[#1e2028] text-[#b5bac1] hover:rounded-2xl hover:bg-[#23a559] hover:text-white" data-tooltip="Dashboard"><ArrowLeft className="h-5 w-5" /></Link></div></aside>;
}

function RoomChannelSidebar({ room, voiceConnected, onVoice, onAI }: { room: RoomDetail; voiceConnected: boolean; onVoice: () => void; onAI: () => void }) {
  return <aside className="hidden min-h-0 flex-col border-r border-black/30 bg-[#121319] lg:flex"><div className="flex h-[58px] items-center border-b border-black/30 px-4 shadow-[0_2px_12px_rgba(0,0,0,.2)]"><div className="min-w-0 flex-1"><p className="truncate text-sm font-black text-white">{EXAM_CATALOG[room.exam_type]?.name}</p><p className="text-[9px] font-bold uppercase tracking-wider text-[#949ba4]">Study server · Level 7</p></div><ChevronDown className="h-4 w-4 text-[#b5bac1]" /></div><div className="discord-scrollbar min-h-0 flex-1 overflow-y-auto px-2 py-3"><div className="mb-4 rounded-lg bg-[linear-gradient(135deg,rgba(88,101,242,.2),rgba(235,69,158,.12))] p-3 ring-1 ring-[#5865f2]/25"><div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-[#c9cdfb]"><Activity className="h-3.5 w-3.5 text-emerald-400" /> Server boost</div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/30"><div className="h-full w-[72%] rounded-full bg-gradient-to-r from-[#5865f2] to-[#eb459e]" /></div><p className="mt-1.5 text-[9px] font-semibold text-[#aeb3bd]">72% weekly activity goal</p></div><SideCategory title="START HERE"><SideItem icon={ShieldCheck} label="rules-and-roadmap" /><SideItem icon={Radio} label="announcements" badge="2" /></SideCategory><SideCategory title="TEXT CHANNELS"><SideItem icon={Hash} label="general" /><SideItem icon={Hash} label={room.name} active /><SideItem icon={Library} label="resources" /><SideItem icon={Swords} label="daily-challenge" badge="NEW" /></SideCategory><SideCategory title="AI LAB"><button onClick={onAI} className="sidebar-channel group"><Bot className="h-[18px] w-[18px] text-[#c9cdfb]" /><span className="min-w-0 flex-1 truncate">ask-ai-tutor</span><Sparkles className="h-3.5 w-3.5 text-[#eb459e]" /></button></SideCategory><SideCategory title="VOICE CHANNELS"><button onClick={onVoice} className={cn("sidebar-channel group", voiceConnected && "sidebar-channel-active text-emerald-300")}><Volume2 className="h-[18px] w-[18px]" /><span className="flex-1 text-left">deep-focus</span>{voiceConnected && <Radio className="h-3.5 w-3.5 animate-pulse" />}</button></SideCategory></div>{voiceConnected && <div className="border-t border-black/30 bg-[#0d1712] p-3"><div className="flex items-center gap-2"><Activity className="h-4 w-4 animate-pulse text-emerald-400" /><div className="flex-1"><p className="text-[11px] font-black text-emerald-300">Voice connected</p><p className="text-[9px] text-[#aeb3bd]">deep-focus / {room.name}</p></div></div><div className="mt-3 grid grid-cols-3 gap-1"><VoiceButton icon={Mic2} /><VoiceButton icon={Headphones} /><VoiceButton icon={X} onClick={onVoice} danger /></div></div>}<div className="flex h-[54px] items-center gap-2 bg-[#0c0d11] px-2"><Avatar name="You" index={0} size="sm" online /><div className="min-w-0 flex-1"><p className="truncate text-xs font-black text-white">VISION learner</p><p className="text-[9px] text-emerald-400">Focused</p></div><Mic2 className="h-4 w-4 text-[#b5bac1]" /><Settings2 className="h-4 w-4 text-[#b5bac1]" /></div></aside>;
}

function SideCategory({ title, children }: { title: string; children: React.ReactNode }) { return <div className="mb-5"><p className="mb-1 flex items-center px-1.5 text-[10px] font-black tracking-[.08em] text-[#949ba4]"><ChevronDown className="mr-0.5 h-3 w-3" />{title}</p><div className="space-y-0.5">{children}</div></div>; }
function SideItem({ icon: Icon, label, active, badge }: { icon: typeof Hash; label: string; active?: boolean; badge?: string }) { return <button className={cn("sidebar-channel group", active && "sidebar-channel-active")}><Icon className="h-[18px] w-[18px]" /><span className="min-w-0 flex-1 truncate text-left">{label}</span>{badge && <span className={cn("rounded px-1 text-[8px] font-black", badge === "NEW" ? "bg-emerald-500/15 text-emerald-300" : "bg-[#ed4245] text-white")}>{badge}</span>}</button>; }

function ChannelWelcome({ room, examName, onAI }: { room: RoomDetail; examName: string; onAI: () => void }) {
  return <div className="relative overflow-hidden px-5 pb-3 pt-14 sm:px-8"><div className="absolute inset-x-0 top-0 h-36 bg-[radial-gradient(circle_at_20%_0%,rgba(88,101,242,.22),transparent_35%),radial-gradient(circle_at_80%_0%,rgba(235,69,158,.15),transparent_30%)]" /><div className="relative flex h-20 w-20 items-center justify-center rounded-[28px] bg-gradient-to-br from-[#5865f2] via-[#7c3aed] to-[#eb459e] text-white shadow-[0_18px_60px_rgba(88,101,242,.35)]"><Hash className="h-10 w-10" /><span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border-4 border-[#17181f] bg-emerald-400" /></div><h2 className="relative mt-5 text-3xl font-black tracking-[-.03em] text-white">Welcome to #{room.name}!</h2><p className="relative mt-1 text-sm font-medium text-[#b5bac1]">This is the start of the <strong className="text-[#f2f3f5]">#{room.name}</strong> channel in the {examName} server.</p><div className="relative mt-5 flex flex-wrap gap-2"><button onClick={onAI} className="flex items-center gap-2 rounded-lg bg-[#5865f2] px-3 py-2 text-[11px] font-black text-white hover:bg-[#4752c4]"><Bot className="h-3.5 w-3.5" /> Ask AI Tutor</button><button onClick={() => toast("Invite links are coming next", { icon: "🔗" })} className="flex items-center gap-2 rounded-lg bg-[#272933] px-3 py-2 text-[11px] font-black text-[#f2f3f5] hover:bg-[#353742]"><Users className="h-3.5 w-3.5" /> Invite study buddy</button><span className="flex items-center gap-1.5 rounded-lg bg-[#272933]/70 px-3 py-2 text-[10px] font-bold text-[#b5bac1]">{room.is_public ? <><Radio className="h-3 w-3 text-emerald-400" /> Public channel</> : <><Lock className="h-3 w-3 text-amber-300" /> Private squad</>}</span></div></div>;
}

function ChatMessage({ message, grouped, reactions, onReact, onReply }: { message: Message; grouped: boolean; reactions: Record<string, number>; onReact: (emoji: string) => void; onReply: () => void }) {
  const isAI = message.type === "ai";
  const isSystem = message.type === "system";
  const isQuestion = message.type === "question";
  if (isSystem) return <div className="group flex items-center gap-2 px-5 py-2 text-[11px] font-semibold text-[#949ba4] hover:bg-white/[0.025]"><div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#23a559]/15"><Activity className="h-3 w-3 text-emerald-400" /></div><span>{message.content.replace(/\*\*/g, "")}</span><span className="text-[#6f7480]">· {formatTime(message.created_at)}</span></div>;
  return <article className={cn("group relative flex px-4 hover:bg-[#0e0f13]/40 sm:px-5", grouped ? "py-0.5" : "mt-4 py-1.5", isAI && !grouped && "border-l-2 border-[#5865f2] bg-[#5865f2]/[.045]")}>
    <div className="w-11 shrink-0">{!grouped && <Avatar name={isAI ? "AI" : message.user_name} index={isAI ? 0 : message.user_name.length} ai={isAI} online />}{grouped && <span className="invisible text-[9px] text-[#6f7480] group-hover:visible">{formatTime(message.created_at)}</span>}</div>
    <div className="min-w-0 flex-1">{!grouped && <div className="mb-0.5 flex flex-wrap items-baseline gap-2"><span className={cn("text-[13px] font-black", isAI ? "text-[#c9cdfb]" : "text-[#f2f3f5]")}>{isAI ? "AI Tutor" : message.user_name}</span>{isAI && <span className="rounded bg-[#5865f2] px-1.5 py-0.5 text-[8px] font-black uppercase text-white">APP</span>}{isQuestion && <span className="rounded bg-[#eb459e]/15 px-1.5 py-0.5 text-[8px] font-black uppercase text-[#f2a4d2]">Question</span>}<time className="text-[10px] font-medium text-[#949ba4]">{formatFullTime(message.created_at)}</time></div>}<div className={cn("whitespace-pre-wrap break-words text-sm font-medium leading-[1.45rem]", isAI ? "mt-1 max-w-3xl rounded-xl border border-[#5865f2]/20 bg-[linear-gradient(135deg,rgba(88,101,242,.12),rgba(124,58,237,.06))] p-3.5 text-[#e8e9ec]" : isQuestion ? "text-[#d9dafb]" : "text-[#dbdee1]")}>{message.content}</div>{Object.keys(reactions).length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{Object.entries(reactions).map(([emoji, count]) => <button key={emoji} onClick={() => onReact(emoji)} className="flex h-7 items-center gap-1 rounded-lg border border-[#5865f2]/35 bg-[#5865f2]/10 px-2 text-xs text-white hover:bg-[#5865f2]/20"><span>{emoji}</span><span className="text-[10px] font-black text-[#b8c0ff]">{count}</span></button>)}</div>}</div>
    <div className="absolute -top-4 right-4 hidden overflow-hidden rounded-lg border border-black/30 bg-[#252730] shadow-xl group-hover:flex"><MessageAction title="React" onClick={() => onReact(REACTIONS[Math.floor(Math.random() * REACTIONS.length)])}><SmilePlus className="h-4 w-4" /></MessageAction><MessageAction title="Reply" onClick={onReply}><MessageSquareReply className="h-4 w-4" /></MessageAction><MessageAction title="Copy" onClick={() => { void navigator.clipboard.writeText(message.content); toast.success("Message copied"); }}><Clipboard className="h-4 w-4" /></MessageAction><MessageAction title="More" onClick={() => toast("More message actions are coming next")}><MoreHorizontal className="h-4 w-4" /></MessageAction></div>
  </article>;
}

function MemberPanel({ room, online, offline, onMention, onClose, onLeave }: { room: RoomDetail; online: Member[]; offline: Member[]; onMention: (name: string) => void; onClose: () => void; onLeave: () => void }) {
  return <aside className="absolute inset-y-0 right-0 z-30 flex w-60 flex-col border-l border-black/30 bg-[#121319] shadow-[-20px_0_50px_rgba(0,0,0,.3)] 2xl:static 2xl:z-auto 2xl:shadow-none"><div className="flex h-[58px] items-center border-b border-black/30 px-4"><Users className="mr-2 h-4 w-4 text-[#949ba4]" /><span className="text-xs font-black text-white">Members — {room.members.length}</span><button onClick={onClose} className="ml-auto rounded p-1 text-[#949ba4] hover:bg-white/10 hover:text-white"><X className="h-4 w-4" /></button></div><div className="discord-scrollbar min-h-0 flex-1 overflow-y-auto p-3"><MemberGroup title={`ONLINE — ${online.length}`} members={online} onMention={onMention} start={0} />{offline.length > 0 && <MemberGroup title={`OFFLINE — ${offline.length}`} members={offline} onMention={onMention} start={online.length} offline />}<div className="mt-6 rounded-xl border border-[#5865f2]/20 bg-gradient-to-br from-[#5865f2]/15 to-[#eb459e]/5 p-3"><div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-[#c9cdfb]"><Zap className="h-3.5 w-3.5" /> Channel pulse</div><p className="mt-2 text-xs font-bold text-white">Squad energy is high</p><p className="mt-1 text-[10px] leading-4 text-[#aeb3bd]">Send a challenge or ask the AI tutor to keep momentum moving.</p></div></div><div className="border-t border-black/30 bg-[#0c0d11] p-2"><button onClick={onLeave} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-[#ed4245] hover:bg-[#ed4245]/10"><LogOut className="h-4 w-4" />Leave channel</button></div></aside>;
}

function MemberGroup({ title, members, onMention, start, offline }: { title: string; members: Member[]; onMention: (name: string) => void; start: number; offline?: boolean }) { return <div className="mb-5"><p className="mb-2 px-1 text-[10px] font-black tracking-[.08em] text-[#949ba4]">{title}</p><div className="space-y-0.5">{members.map((member, index) => <button key={member.id} onClick={() => onMention(member.name)} className={cn("group flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left hover:bg-white/[0.06]", offline && "opacity-45 hover:opacity-80")}><Avatar name={member.name} index={start + index} size="sm" online={member.is_online} /><div className="min-w-0 flex-1"><p className={cn("truncate text-xs font-bold", index === 0 && !offline ? "text-[#f0b232]" : "text-[#b5bac1] group-hover:text-white")}>{member.name}</p><p className="truncate text-[9px] text-[#6f7480]">{index === 0 && !offline ? "Channel founder" : member.is_online ? "Studying now" : "Offline"}</p></div>{index === 0 && !offline && <ShieldCheck className="h-3.5 w-3.5 text-[#f0b232]" />}</button>)}</div></div>; }

function Avatar({ name, index, size = "md", online, ai }: { name: string; index: number; size?: "sm" | "md"; online?: boolean; ai?: boolean }) { return <div className="relative w-fit"><div className={cn("flex items-center justify-center rounded-full bg-gradient-to-br font-black text-white shadow-md", AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length], size === "sm" ? "h-8 w-8 text-[10px]" : "h-10 w-10 text-xs", ai && "from-[#5865f2] via-[#7c3aed] to-[#eb459e]")}>{ai ? <Bot className="h-5 w-5" /> : name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</div>{online && <span className={cn("absolute -bottom-0.5 -right-0.5 rounded-full border-[3px] border-[#17181f] bg-emerald-400", size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")} />}</div>; }
function HeaderButton({ title, active, onClick, children }: { title: string; active?: boolean; onClick: () => void; children: React.ReactNode }) { return <button onClick={onClick} title={title} className={cn("flex h-8 w-8 items-center justify-center rounded-md text-[#b5bac1] transition hover:bg-white/[0.07] hover:text-white", active && "bg-white/[0.08] text-white")}>{children}</button>; }
function ComposerButton({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) { return <button onClick={onClick} title={title} className="flex h-8 w-8 items-center justify-center rounded-lg text-[#b5bac1] transition hover:bg-white/[0.07] hover:text-white">{children}</button>; }
function MessageAction({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) { return <button onClick={onClick} title={title} className="flex h-8 w-8 items-center justify-center text-[#b5bac1] hover:bg-white/10 hover:text-white">{children}</button>; }
function VoiceButton({ icon: Icon, onClick, danger }: { icon: typeof Mic2; onClick?: () => void; danger?: boolean }) { return <button onClick={onClick} className={cn("flex h-8 items-center justify-center rounded-md bg-white/[0.06] text-[#b5bac1] hover:bg-white/10 hover:text-white", danger && "text-[#ed4245] hover:bg-[#ed4245]/15 hover:text-[#ff6b6b]")}><Icon className="h-4 w-4" /></button>; }
function AIThinking() { return <div className="mt-4 flex gap-3 border-l-2 border-[#5865f2] bg-[#5865f2]/[.045] px-5 py-3"><Avatar name="AI" index={0} ai online /><div><div className="flex items-center gap-2"><span className="text-[13px] font-black text-[#c9cdfb]">AI Tutor</span><span className="rounded bg-[#5865f2] px-1.5 py-0.5 text-[8px] font-black text-white">APP</span></div><div className="mt-2 flex items-center gap-1.5 rounded-xl border border-[#5865f2]/20 bg-[#5865f2]/10 px-4 py-3">{[0, 1, 2].map((item) => <span key={item} className="h-2 w-2 animate-bounce rounded-full bg-[#c9cdfb]" style={{ animationDelay: `${item * 140}ms` }} />)}<span className="ml-2 text-xs font-bold text-[#b8c0ff]">Synthesizing an answer…</span></div></div></div>; }
function RoomLoading() { return <div className="discord-space -mx-2 -mt-3 flex h-[calc(100dvh-8.5rem)] min-h-[650px] items-center justify-center rounded-[22px] border border-white/10"><div className="text-center"><div className="relative mx-auto h-16 w-16"><div className="absolute inset-0 animate-ping rounded-2xl bg-[#5865f2]/30" /><div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5865f2] to-[#eb459e]"><Radio className="h-7 w-7 animate-pulse text-white" /></div></div><p className="mt-5 text-sm font-black text-white">Connecting to channel…</p><p className="mt-1 text-xs text-[#949ba4]">Syncing messages and member presence</p></div></div>; }
function RoomUnavailable() { return <div className="flex h-[60vh] flex-col items-center justify-center text-center"><div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#ed4245]/15"><X className="h-7 w-7 text-[#ed4245]" /></div><h2 className="mt-4 text-lg font-black text-white">Channel unavailable</h2><Link href="/student/study-rooms" className="mt-4 rounded-lg bg-[#5865f2] px-4 py-2 text-xs font-black text-white">Back to discovery</Link></div>; }
function formatTime(value: string) { return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
function formatFullTime(value: string) { return new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); }
