"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity, Bot, Check, ChevronDown, Compass, Crown,
  Flame, Globe2, GraduationCap, Hash, Headphones, Loader2, Lock,
  MessageCircle, Mic2, Plus, Radio, Search, ShieldCheck, Sparkles, Swords,
  Users, Volume2, X, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { cn } from "@/lib/utils";

interface StudyRoom {
  id: string;
  name: string;
  description: string | null;
  exam_type: string;
  subject: string | null;
  max_members: number;
  is_public: boolean;
  status: string;
  created_by_id: string;
  created_at: string;
  member_count: number;
  is_member: boolean;
}

const SERVER_GRADIENTS = [
  "from-[#5865f2] to-[#7c3aed]", "from-[#f43f5e] to-[#be123c]",
  "from-[#06b6d4] to-[#2563eb]", "from-[#10b981] to-[#047857]",
  "from-[#f59e0b] to-[#ea580c]", "from-[#ec4899] to-[#9333ea]",
];

const EMPTY_FORM = {
  name: "", description: "", exam_type: "NEET_PG", subject: "",
  max_members: 20, is_public: true,
};

export default function StudyRoomsPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<StudyRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterExam, setFilterExam] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/study-rooms", { cache: "no-store" });
      const data = await response.json().catch(() => []);
      if (!response.ok) throw new Error(data.detail || data.error || "Could not load channels");
      setRooms(data);
      setSelectedId((current) => current ?? data[0]?.id ?? null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load study channels");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchRooms(); }, [fetchRooms]);

  const visibleRooms = useMemo(() => rooms.filter((room) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesExam = !filterExam || room.exam_type === filterExam;
    const matchesQuery = !query || [room.name, room.description, room.subject]
      .some((value) => value?.toLowerCase().includes(query));
    return matchesExam && matchesQuery;
  }), [filterExam, rooms, searchQuery]);

  const selectedRoom = rooms.find((room) => room.id === selectedId) ?? visibleRooms[0] ?? null;
  const activeExams = useMemo(() => Object.entries(EXAM_CATALOG).filter(([key]) => rooms.some((room) => room.exam_type === key)), [rooms]);
  const onlineCount = rooms.reduce((total, room) => total + room.member_count, 0);

  async function handleJoin(room: StudyRoom) {
    if (room.is_member) {
      router.push(`/student/study-rooms/${room.id}`);
      return;
    }
    setJoining(room.id);
    try {
      const response = await fetch(`/api/study-rooms/${room.id}/join`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || data.error || "Could not join channel");
      toast.success(`Connected to #${room.name}`);
      router.push(`/student/study-rooms/${room.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join channel");
      setJoining(null);
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) return toast.error("Give your channel a name");
    setCreating(true);
    try {
      const response = await fetch("/api/study-rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const room = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(room.detail || room.error || "Could not create channel");
      toast.success("Your study server is live");
      router.push(`/student/study-rooms/${room.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create channel");
      setCreating(false);
    }
  }

  return (
    <div className="discord-space relative -mx-2 -mt-3 overflow-hidden rounded-[22px] border border-white/10 shadow-[0_35px_120px_rgba(0,0,0,.65)] sm:-mx-3">
      <div className="discord-aurora" />
      <div className="relative grid h-[calc(100dvh-8.5rem)] min-h-[650px] grid-cols-[68px_minmax(0,1fr)] lg:grid-cols-[72px_252px_minmax(0,1fr)]">
        <ServerRail
          rooms={rooms}
          activeExams={activeExams}
          filterExam={filterExam}
          onFilter={setFilterExam}
          onCreate={() => setCreateOpen(true)}
        />

        <ChannelSidebar
          rooms={rooms}
          filterExam={filterExam}
          selectedId={selectedId}
          onSelect={(room) => { setSelectedId(room.id); setFilterExam(room.exam_type); }}
          onCreate={() => setCreateOpen(true)}
          onlineCount={onlineCount}
        />

        <main className="relative flex min-w-0 flex-col bg-[#17181f]/95">
          <header className="flex h-[58px] shrink-0 items-center gap-3 border-b border-black/30 bg-[#1c1d25]/90 px-4 shadow-[0_2px_12px_rgba(0,0,0,.24)] sm:px-5">
            <Compass className="h-5 w-5 text-[#b5bac1]" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#f2f3f5]">Channel Discovery</p>
              <p className="hidden text-[11px] text-[#aeb3bd] sm:block">Find your people. Build streaks. Destroy the syllabus.</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="relative hidden md:block">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8e9297]" />
                <input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search channels"
                  className="h-8 w-52 rounded-md border border-white/[0.06] bg-[#0f1015] pl-9 pr-3 text-xs text-[#f2f3f5] outline-none transition focus:border-[#5865f2] focus:ring-2 focus:ring-[#5865f2]/20"
                />
              </div>
              <button onClick={() => setCreateOpen(true)} className="discord-action-button">
                <Plus className="h-4 w-4" /><span className="hidden sm:inline">New channel</span>
              </button>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <section className="relative m-4 overflow-hidden rounded-2xl border border-[#7c5cff]/30 bg-[linear-gradient(125deg,#342c72_0%,#6d28d9_42%,#db2777_100%)] p-5 shadow-[0_24px_80px_rgba(88,101,242,.28)] sm:m-5 sm:p-7">
              <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-cyan-300/20 blur-3xl" />
              <div className="absolute bottom-0 right-8 hidden h-40 w-40 rotate-12 rounded-[2.5rem] border border-white/15 bg-white/10 shadow-2xl backdrop-blur-xl lg:block" />
              <div className="relative max-w-2xl">
                <div className="mb-4 flex items-center gap-2">
                  <span className="flex h-7 items-center gap-1.5 rounded-full border border-white/20 bg-black/20 px-3 text-[10px] font-black uppercase tracking-[.16em] text-white"><Radio className="h-3 w-3 animate-pulse text-emerald-300" /> Live campus</span>
                  <span className="text-xs font-semibold text-white/80">{onlineCount} learners connected</span>
                </div>
                <h1 className="text-3xl font-black leading-[.95] tracking-[-.04em] text-white sm:text-5xl">Your exam squad<br /><span className="text-cyan-200">is already here.</span></h1>
                <p className="mt-4 max-w-xl text-sm font-medium leading-6 text-white/80 sm:text-base">Drop into focused channels, challenge peers, share resources and summon an AI tutor without leaving the conversation.</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  <button onClick={() => setCreateOpen(true)} className="rounded-lg bg-white px-4 py-2.5 text-xs font-black text-[#332b70] shadow-xl transition hover:-translate-y-0.5 hover:shadow-white/20"><Plus className="mr-1.5 inline h-3.5 w-3.5" />Launch a server</button>
                  <button onClick={() => document.getElementById("channel-grid")?.scrollIntoView({ behavior: "smooth" })} className="rounded-lg border border-white/25 bg-black/20 px-4 py-2.5 text-xs font-bold text-white backdrop-blur transition hover:bg-white/15">Explore channels</button>
                </div>
              </div>
            </section>

            <div className="px-4 pb-6 sm:px-5">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 md:hidden">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8e9297]" />
                  <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search channels" className="h-10 w-full rounded-lg bg-[#0f1015] pl-10 pr-3 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-[#5865f2]" />
                </div>
                <div className="ml-auto flex items-center gap-2 text-xs font-bold text-[#b5bac1]">
                  <Activity className="h-4 w-4 text-emerald-400" /> {visibleRooms.length} active channels
                </div>
              </div>

              {loading ? <ChannelSkeleton /> : visibleRooms.length === 0 ? (
                <EmptyChannels onCreate={() => setCreateOpen(true)} />
              ) : (
                <div id="channel-grid" className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
                  <div className="grid auto-rows-min gap-3 sm:grid-cols-2">
                    {visibleRooms.map((room, index) => (
                      <ChannelCard
                        key={room.id}
                        room={room}
                        active={selectedRoom?.id === room.id}
                        gradient={SERVER_GRADIENTS[index % SERVER_GRADIENTS.length]}
                        joining={joining === room.id}
                        onSelect={() => setSelectedId(room.id)}
                        onEnter={() => void handleJoin(room)}
                      />
                    ))}
                  </div>
                  <RoomPreview room={selectedRoom} joining={joining === selectedRoom?.id} onEnter={() => selectedRoom && void handleJoin(selectedRoom)} />
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {createOpen && (
        <CreateChannelModal
          form={form}
          setForm={setForm}
          creating={creating}
          onClose={() => { if (!creating) setCreateOpen(false); }}
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
}

function ServerRail({ rooms, activeExams, filterExam, onFilter, onCreate }: {
  rooms: StudyRoom[];
  activeExams: [string, (typeof EXAM_CATALOG)[string]][];
  filterExam: string;
  onFilter: (exam: string) => void;
  onCreate: () => void;
}) {
  return (
    <aside className="flex min-h-0 flex-col items-center gap-2 border-r border-black/40 bg-[#0d0e12] py-3">
      <button onClick={() => onFilter("")} className={cn("server-orb group bg-[linear-gradient(145deg,#5865f2,#7c3aed)]", !filterExam && "server-orb-active")} data-tooltip="Discover">
        <Compass className="h-6 w-6" /><span className="server-pill" />
      </button>
      <div className="my-0.5 h-px w-8 bg-white/10" />
      <div className="discord-scrollbar flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto px-2 py-0.5">
        {activeExams.map(([key, exam], index) => (
          <button key={key} onClick={() => onFilter(key)} className={cn("server-orb group bg-gradient-to-br", SERVER_GRADIENTS[index % SERVER_GRADIENTS.length], filterExam === key && "server-orb-active")} data-tooltip={exam.name}>
            <span className="text-[11px] font-black tracking-tight">{exam.name.split(" ").map((part) => part[0]).join("").slice(0, 3)}</span>
            <span className="server-pill" />
            <span className="absolute -bottom-1 -right-1 min-w-4 rounded-full border-2 border-[#0d0e12] bg-[#ed4245] px-1 text-[8px] font-black leading-3.5 text-white">{rooms.filter((room) => room.exam_type === key).length}</span>
          </button>
        ))}
      </div>
      <button onClick={onCreate} className="server-orb group bg-[#1e2028] text-emerald-400 hover:rounded-2xl hover:bg-emerald-500 hover:text-white" data-tooltip="Create server"><Plus className="h-5 w-5" /></button>
      <Link href="/student/dashboard" className="server-orb group bg-[#1e2028] text-[#b5bac1] hover:rounded-2xl hover:bg-[#5865f2] hover:text-white" data-tooltip="Dashboard"><GraduationCap className="h-5 w-5" /></Link>
    </aside>
  );
}

function ChannelSidebar({ rooms, filterExam, selectedId, onSelect, onCreate, onlineCount }: {
  rooms: StudyRoom[];
  filterExam: string;
  selectedId: string | null;
  onSelect: (room: StudyRoom) => void;
  onCreate: () => void;
  onlineCount: number;
}) {
  const shown = filterExam ? rooms.filter((room) => room.exam_type === filterExam) : rooms;
  const title = filterExam ? EXAM_CATALOG[filterExam]?.name : "VISION Study Hub";
  return (
    <aside className="hidden min-h-0 flex-col border-r border-black/30 bg-[#121319] lg:flex">
      <button className="group flex h-[58px] items-center border-b border-black/30 px-4 text-left shadow-[0_2px_12px_rgba(0,0,0,.2)]">
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-black text-[#f2f3f5]">{title}</p><p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">Level-up campus</p></div>
        <ChevronDown className="h-4 w-4 text-[#b5bac1] transition group-hover:rotate-180" />
      </button>
      <div className="discord-scrollbar min-h-0 flex-1 overflow-y-auto px-2 py-3">
        <div className="mb-4 rounded-lg bg-[#0b0c10] p-2 text-xs font-semibold text-[#b5bac1] shadow-inner"><Search className="mr-2 inline h-3.5 w-3.5" />Find a channel</div>
        <ChannelCategory title="START HERE" action={onCreate}>
          <SidebarChannel icon={Compass} label="channel-discovery" active={!selectedId} />
          <SidebarChannel icon={ShieldCheck} label="community-rules" />
          <SidebarChannel icon={Sparkles} label="announcements" badge="3" />
        </ChannelCategory>
        <ChannelCategory title="STUDY CHANNELS" action={onCreate}>
          {shown.slice(0, 12).map((room) => (
            <button key={room.id} onClick={() => onSelect(room)} className={cn("sidebar-channel group", selectedId === room.id && "sidebar-channel-active")}>
              {room.is_public ? <Hash className="h-[18px] w-[18px]" /> : <Lock className="h-4 w-4" />}
              <span className="min-w-0 flex-1 truncate">{room.name}</span>
              {room.member_count > 0 && <span className="text-[10px] font-bold text-[#6f7480] group-hover:text-[#b5bac1]">{room.member_count}</span>}
            </button>
          ))}
        </ChannelCategory>
        <ChannelCategory title="VOICE LOUNGES">
          <SidebarChannel icon={Volume2} label="deep-focus" online />
          <SidebarChannel icon={Mic2} label="rapid-revision" />
        </ChannelCategory>
      </div>
      <div className="flex h-[54px] items-center gap-2 bg-[#0c0d11] px-2">
        <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#5865f2] to-[#eb459e] text-xs font-black text-white">V<span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-[3px] border-[#0c0d11] bg-emerald-400" /></div>
        <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-[#f2f3f5]">VISION learner</p><p className="text-[10px] font-semibold text-emerald-400">Online · {onlineCount} peers</p></div>
        <Headphones className="h-4 w-4 text-[#b5bac1]" /><Mic2 className="h-4 w-4 text-[#b5bac1]" />
      </div>
    </aside>
  );
}

function ChannelCategory({ title, action, children }: { title: string; action?: () => void; children: React.ReactNode }) {
  return <div className="mb-5"><div className="mb-1 flex items-center px-1.5 text-[10px] font-black tracking-[.08em] text-[#949ba4]"><ChevronDown className="mr-0.5 h-3 w-3" />{title}{action && <button onClick={action} className="ml-auto rounded p-0.5 hover:bg-white/10 hover:text-white" aria-label={`Add to ${title}`}><Plus className="h-3.5 w-3.5" /></button>}</div><div className="space-y-0.5">{children}</div></div>;
}

function SidebarChannel({ icon: Icon, label, active, badge, online }: { icon: typeof Hash; label: string; active?: boolean; badge?: string; online?: boolean }) {
  return <button className={cn("sidebar-channel group", active && "sidebar-channel-active")}><Icon className="h-[18px] w-[18px]" /><span className="min-w-0 flex-1 truncate">{label}</span>{online && <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />}{badge && <span className="rounded-full bg-[#ed4245] px-1.5 text-[9px] font-black text-white">{badge}</span>}</button>;
}

function ChannelCard({ room, active, gradient, joining, onSelect, onEnter }: {
  room: StudyRoom; active: boolean; gradient: string; joining: boolean; onSelect: () => void; onEnter: () => void;
}) {
  const full = room.member_count >= room.max_members;
  return (
    <article onClick={onSelect} className={cn("discord-channel-card group cursor-pointer", active && "discord-channel-card-active")}>
      <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r opacity-80", gradient)} />
      <div className="flex items-start gap-3">
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-gradient-to-br text-white shadow-lg transition group-hover:rounded-xl group-hover:scale-105", gradient)}><Hash className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5"><h3 className="truncate text-[15px] font-black text-[#f2f3f5]">{room.name}</h3>{!room.is_public && <Lock className="h-3 w-3 text-amber-300" />}</div>
          <p className="mt-0.5 text-[11px] font-semibold text-[#b5bac1]">{EXAM_CATALOG[room.exam_type]?.name ?? room.exam_type}{room.subject ? ` · ${room.subject}` : ""}</p>
        </div>
        {active && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#5865f2] text-white"><Check className="h-3 w-3" /></span>}
      </div>
      <p className="mt-3 line-clamp-2 min-h-10 text-xs font-medium leading-5 text-[#c4c8cf]">{room.description || "A focused space for ambitious learners to solve, share and level up together."}</p>
      <div className="mt-4 flex items-center gap-3 border-t border-white/[0.07] pt-3">
        <div className="flex -space-x-2">{[0, 1, 2].slice(0, Math.min(3, room.member_count)).map((item) => <div key={item} className={cn("flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#1c1d25] bg-gradient-to-br text-[8px] font-black text-white", SERVER_GRADIENTS[(item + room.name.length) % SERVER_GRADIENTS.length])}>{room.name[(item + 1) % room.name.length]?.toUpperCase()}</div>)}</div>
        <span className="text-[11px] font-bold text-[#aeb3bd]"><span className="text-emerald-400">●</span> {room.member_count} / {room.max_members}</span>
        <button onClick={(event) => { event.stopPropagation(); onEnter(); }} disabled={joining || full} className={cn("ml-auto flex h-8 items-center gap-1.5 rounded-md px-3 text-[11px] font-black transition", room.is_member ? "bg-[#5865f2] text-white hover:bg-[#4752c4]" : "bg-[#248046] text-white hover:bg-[#1a6334]", full && "cursor-not-allowed bg-[#3f4147] text-[#949ba4]")}>{joining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : room.is_member ? <><MessageCircle className="h-3.5 w-3.5" /> Open</> : full ? "Full" : <><Zap className="h-3.5 w-3.5" /> Join</>}</button>
      </div>
    </article>
  );
}

function RoomPreview({ room, joining, onEnter }: { room: StudyRoom | null; joining: boolean; onEnter: () => void }) {
  if (!room) return null;
  const percentage = Math.min(100, Math.round(room.member_count / room.max_members * 100));
  return (
    <aside className="sticky top-0 hidden h-fit overflow-hidden rounded-xl border border-white/10 bg-[#111218] shadow-[0_24px_80px_rgba(0,0,0,.35)] xl:block">
      <div className="relative h-28 overflow-hidden bg-[linear-gradient(135deg,#5865f2,#7c3aed_48%,#eb459e)]">
        <div className="absolute -right-6 -top-8 h-28 w-28 rounded-full border-[18px] border-white/10" />
        <div className="absolute bottom-3 left-4 flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-[#111218] bg-[#1e1f27] text-white shadow-xl"><Hash className="h-7 w-7" /></div>
      </div>
      <div className="p-4 pt-3">
        <div className="flex items-center gap-2"><h3 className="text-lg font-black text-white">{room.name}</h3>{room.is_member && <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-emerald-300">Joined</span>}</div>
        <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-[#949ba4]">{EXAM_CATALOG[room.exam_type]?.name} · {room.subject || "All subjects"}</p>
        <p className="mt-4 text-xs font-medium leading-5 text-[#c4c8cf]">{room.description || "No description yet. Join the channel and start the conversation."}</p>
        <div className="mt-4 grid grid-cols-2 gap-2"><MiniStat icon={Users} value={room.member_count} label="members" /><MiniStat icon={Flame} value="Live" label="activity" /></div>
        <div className="mt-4"><div className="mb-1.5 flex justify-between text-[10px] font-bold text-[#aeb3bd]"><span>Channel capacity</span><span>{percentage}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[#2b2d35]"><div className="h-full rounded-full bg-gradient-to-r from-[#5865f2] to-[#eb459e]" style={{ width: `${percentage}%` }} /></div></div>
        <button onClick={onEnter} disabled={joining || room.member_count >= room.max_members} className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#5865f2] py-2.5 text-xs font-black text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#4752c4] disabled:opacity-50">{joining ? <Loader2 className="h-4 w-4 animate-spin" /> : room.is_member ? <><MessageCircle className="h-4 w-4" />Enter channel</> : <><Swords className="h-4 w-4" />Join the squad</>}</button>
      </div>
    </aside>
  );
}

function MiniStat({ icon: Icon, value, label }: { icon: typeof Users; value: string | number; label: string }) {
  return <div className="rounded-lg bg-[#1d1f27] p-2.5"><Icon className="mb-1 h-3.5 w-3.5 text-[#8ea1e1]" /><p className="text-sm font-black text-white">{value}</p><p className="text-[9px] font-bold uppercase tracking-wider text-[#949ba4]">{label}</p></div>;
}

function ChannelSkeleton() {
  return <div className="grid gap-3 sm:grid-cols-2 xl:pr-[316px]">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-44 animate-pulse rounded-xl border border-white/[0.06] bg-[#20212a] p-4"><div className="h-10 w-10 rounded-2xl bg-white/10" /><div className="mt-5 h-3 w-3/4 rounded bg-white/10" /><div className="mt-2 h-3 w-1/2 rounded bg-white/[0.06]" /></div>)}</div>;
}

function EmptyChannels({ onCreate }: { onCreate: () => void }) {
  return <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-[#5865f2]/30 bg-[#111218] text-center"><div className="flex h-20 w-20 items-center justify-center rounded-[28px] bg-gradient-to-br from-[#5865f2] to-[#eb459e] shadow-[0_20px_60px_rgba(88,101,242,.35)]"><Radio className="h-9 w-9 text-white" /></div><h2 className="mt-5 text-xl font-black text-white">No signal found</h2><p className="mt-2 max-w-sm text-sm text-[#b5bac1]">No channels match this frequency. Clear the filters or become the founder of a new study server.</p><button onClick={onCreate} className="mt-5 rounded-lg bg-[#5865f2] px-5 py-2.5 text-xs font-black text-white hover:bg-[#4752c4]">Create the first channel</button></div>;
}

function CreateChannelModal({ form, setForm, creating, onClose, onSubmit }: {
  form: typeof EMPTY_FORM;
  setForm: React.Dispatch<React.SetStateAction<typeof EMPTY_FORM>>;
  creating: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  const exam = EXAM_CATALOG[form.exam_type];
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form onSubmit={onSubmit} className="discord-modal-enter grid w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#1b1c23] shadow-[0_40px_150px_rgba(0,0,0,.8)] md:grid-cols-[1fr_260px]">
        <div className="p-5 sm:p-7">
          <div className="flex items-start justify-between"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#8ea1e1]">New community channel</p><h2 className="mt-1 text-2xl font-black text-white">Create your study signal</h2><p className="mt-1 text-sm text-[#b5bac1]">Give your squad a focused place to learn together.</p></div><button type="button" onClick={onClose} className="rounded-lg p-2 text-[#949ba4] hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button></div>
          <div className="mt-6 space-y-5">
            <Field label="CHANNEL NAME" hint={`${form.name.length}/60`}><div className="relative"><Hash className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#949ba4]" /><input autoFocus required maxLength={60} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") }))} placeholder="anatomy-warriors" className="discord-input pl-10" /></div></Field>
            <Field label="WHAT IS THIS CHANNEL ABOUT?"><textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} maxLength={280} placeholder="Set the mission, study rhythm, and what success looks like..." className="discord-input min-h-24 resize-none py-3" /></Field>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="EXAM SERVER"><select value={form.exam_type} onChange={(event) => setForm((current) => ({ ...current, exam_type: event.target.value }))} className="discord-input"><option value="" disabled>Select exam</option>{Object.entries(EXAM_CATALOG).map(([key, value]) => <option key={key} value={key}>{value.name}</option>)}</select></Field><Field label="SUBJECT"><input value={form.subject} onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))} placeholder="e.g. Anatomy" className="discord-input" /></Field></div>
            <Field label="VISIBILITY"><div className="grid grid-cols-2 gap-2">{[{ value: true, icon: Globe2, title: "Public", copy: "Discoverable" }, { value: false, icon: Lock, title: "Private", copy: "Invite only" }].map(({ value, icon: Icon, title, copy }) => <button key={title} type="button" onClick={() => setForm((current) => ({ ...current, is_public: value }))} className={cn("flex items-center gap-3 rounded-lg border p-3 text-left transition", form.is_public === value ? "border-[#5865f2] bg-[#5865f2]/15" : "border-white/10 bg-[#111218] hover:border-white/20")}><Icon className={cn("h-5 w-5", form.is_public === value ? "text-[#8ea1e1]" : "text-[#949ba4]")} /><span><span className="block text-xs font-black text-white">{title}</span><span className="text-[10px] text-[#949ba4]">{copy}</span></span>{form.is_public === value && <Check className="ml-auto h-4 w-4 text-[#8ea1e1]" />}</button>)}</div></Field>
          </div>
          <div className="mt-7 flex items-center justify-end gap-3"><button type="button" onClick={onClose} className="px-4 py-2 text-xs font-bold text-[#b5bac1] hover:text-white">Cancel</button><button type="submit" disabled={creating} className="flex items-center gap-2 rounded-lg bg-[#5865f2] px-5 py-2.5 text-xs font-black text-white shadow-lg hover:bg-[#4752c4] disabled:opacity-50">{creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}Create channel</button></div>
        </div>
        <aside className="relative hidden overflow-hidden border-l border-black/30 bg-[#111218] p-5 md:block">
          <div className="absolute -right-16 -top-16 h-44 w-44 rounded-full bg-[#5865f2]/30 blur-3xl" />
          <p className="relative text-[10px] font-black uppercase tracking-wider text-[#949ba4]">Live preview</p>
          <div className="relative mt-5 overflow-hidden rounded-xl border border-white/10 bg-[#1e1f27] shadow-2xl"><div className="h-20 bg-gradient-to-br from-[#5865f2] via-[#7c3aed] to-[#eb459e]" /><div className="p-4"><div className="-mt-10 mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-4 border-[#1e1f27] bg-[#111218]"><Hash className="h-5 w-5 text-white" /></div><p className="truncate text-sm font-black text-white">{form.name || "new-channel"}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[#949ba4]">{exam?.name || "Select exam"}</p><p className="mt-3 line-clamp-3 text-[11px] leading-5 text-[#c4c8cf]">{form.description || "Your channel mission will show here. Make it clear, focused and impossible to ignore."}</p><div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-emerald-400"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Ready to launch</div></div></div>
          <div className="relative mt-5 space-y-2 text-[10px] font-semibold text-[#aeb3bd]"><p className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Creator becomes moderator</p><p className="flex items-center gap-2"><Bot className="h-3.5 w-3.5 text-[#8ea1e1]" /> AI tutor included</p><p className="flex items-center gap-2"><Crown className="h-3.5 w-3.5 text-amber-300" /> Persistent chat history</p></div>
        </aside>
      </form>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-2 flex text-[10px] font-black tracking-[.08em] text-[#b5bac1]">{label}{hint && <span className="ml-auto text-[#6f7480]">{hint}</span>}</span>{children}</label>;
}
