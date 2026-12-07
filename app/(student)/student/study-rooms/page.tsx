"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight, Globe2, Hash, Loader2, Lock, Plus, Search, Users, X,
} from "lucide-react";
import { toast } from "sonner";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { ExamSelect } from "@/components/curriculum/ExamPicker";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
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

type Scope = "all" | "joined";

const EMPTY_FORM = {
  name: "", description: "", exam_type: "NEET_PG", subject: "",
  max_members: 20, is_public: true,
};

const CAPACITY_OPTIONS = [5, 10, 20, 50];

export default function StudyRoomsPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<StudyRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterExam, setFilterExam] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [joining, setJoining] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/study-rooms", { cache: "no-store" });
      const data = await response.json().catch(() => []);
      if (!response.ok) throw new Error(data.detail || data.error || "Could not load study rooms");
      setRooms(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load study rooms");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchRooms(); }, [fetchRooms]);

  const visibleRooms = useMemo(() => rooms.filter((room) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesExam = !filterExam || room.exam_type === filterExam;
    const matchesScope = scope === "all" || room.is_member;
    const matchesQuery = !query || [room.name, room.description, room.subject]
      .some((value) => value?.toLowerCase().includes(query));
    return matchesExam && matchesScope && matchesQuery;
  }), [filterExam, rooms, scope, searchQuery]);

  const activeExams = useMemo(
    () => Object.entries(EXAM_CATALOG).filter(([key]) => rooms.some((room) => room.exam_type === key)),
    [rooms],
  );
  const joinedCount = rooms.filter((room) => room.is_member).length;
  const learnerCount = rooms.reduce((total, room) => total + room.member_count, 0);
  const hasFilters = Boolean(filterExam || searchQuery.trim() || scope !== "all");

  function clearFilters() {
    setFilterExam("");
    setSearchQuery("");
    setScope("all");
  }

  async function handleJoin(room: StudyRoom) {
    if (room.is_member) {
      router.push(`/student/study-rooms/${room.id}`);
      return;
    }
    setJoining(room.id);
    try {
      const response = await fetch(`/api/study-rooms/${room.id}/join`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || data.error || "Could not join room");
      toast.success(`Joined ${room.name}`);
      router.push(`/student/study-rooms/${room.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join room");
      setJoining(null);
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) return toast.error("Give your room a name");
    setCreating(true);
    try {
      const response = await fetch("/api/study-rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, name: form.name.trim() }),
      });
      const room = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(room.detail || room.error || "Could not create room");
      toast.success("Room created");
      router.push(`/student/study-rooms/${room.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create room");
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <DashboardHero
        eyebrow="Study rooms"
        title="Study together, stay focused"
        description="Join a room for your exam or subject, discuss problems with peers, and bring in the AI tutor when the group gets stuck."
        icon={<Users className="h-5 w-5" />}
        actions={
          <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> New room
          </button>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Rooms" value={loading ? null : rooms.length} />
        <Stat label="Joined" value={loading ? null : joinedCount} />
        <Stat label="Learners" value={loading ? null : learnerCount} />
      </div>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search rooms by name, subject or description"
              aria-label="Search rooms"
              className="input-field pl-9"
            />
          </div>
          <div className="segmented self-start sm:self-auto" role="tablist" aria-label="Room scope">
            <button type="button" role="tab" aria-selected={scope === "all"} data-active={scope === "all"} onClick={() => setScope("all")}>
              All <span className="tabular ml-1 text-neutral-500">{rooms.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={scope === "joined"} data-active={scope === "joined"} onClick={() => setScope("joined")}>
              Joined <span className="tabular ml-1 text-neutral-500">{joinedCount}</span>
            </button>
          </div>
        </div>

        {activeExams.length > 1 && (
          <div className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Filter by exam">
            <button type="button" className="chip shrink-0" data-active={!filterExam} onClick={() => setFilterExam("")}>All exams</button>
            {activeExams.map(([key, exam]) => (
              <button key={key} type="button" className="chip shrink-0" data-active={filterExam === key} onClick={() => setFilterExam(key)}>
                {exam.name}
              </button>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="section-title mb-0">{scope === "joined" ? "Your rooms" : "Open rooms"}</p>
          {!loading && (
            <p className="tabular text-xs text-neutral-500">{visibleRooms.length} {visibleRooms.length === 1 ? "room" : "rooms"}</p>
          )}
        </div>

        {loading ? <RoomGridSkeleton /> : visibleRooms.length === 0 ? (
          <EmptyRooms filtered={hasFilters && rooms.length > 0} onClear={clearFilters} onCreate={() => setCreateOpen(true)} />
        ) : (
          <div className="stagger-children grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleRooms.map((room) => (
              <RoomCard key={room.id} room={room} joining={joining === room.id} onEnter={() => void handleJoin(room)} />
            ))}
          </div>
        )}
      </section>

      {createOpen && (
        <CreateRoomModal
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

function Stat({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      {value === null ? <span className="skeleton mt-1 h-7 w-12" /> : <span className="stat-value">{value}</span>}
    </div>
  );
}

function RoomCard({ room, joining, onEnter }: { room: StudyRoom; joining: boolean; onEnter: () => void }) {
  const full = room.member_count >= room.max_members;
  const archived = room.status === "ARCHIVED";
  const live = !archived && room.member_count > 0;
  const capacity = Math.min(100, Math.round((room.member_count / Math.max(1, room.max_members)) * 100));
  const examName = EXAM_CATALOG[room.exam_type]?.name ?? room.exam_type;

  return (
    <article className={cn("card-interactive group flex flex-col p-4", room.is_member && "card-accent")}>
      <div className="flex items-start gap-3">
        <span className="icon-box shrink-0 p-2">
          {room.is_public ? <Hash className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold text-white">{room.name}</h3>
          <p className="mt-0.5 truncate text-xs text-neutral-500">
            {examName}{room.subject ? ` · ${room.subject}` : ""}
          </p>
        </div>
        {room.is_member ? (
          <span className="badge badge-white shrink-0">Joined</span>
        ) : !room.is_public ? (
          <span className="badge shrink-0">Private</span>
        ) : null}
      </div>

      <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-neutral-400">
        {room.description || "No description yet."}
      </p>

      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 text-neutral-300">
            <Users className="h-3.5 w-3.5 text-neutral-500" />
            <span className="tabular">{room.member_count}</span>
            <span className="text-neutral-500">/ {room.max_members}</span>
          </span>
          <span className="tabular text-neutral-500">{capacity}% full</span>
        </div>
        <div className="progress-track h-1">
          <div className="progress-fill" style={{ width: `${capacity}%` }} />
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3 border-t border-line pt-3">
        <span className="flex min-w-0 items-center gap-2 text-xs text-neutral-500">
          {live ? <span className="room-live-dot" aria-hidden="true" /> : <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-neutral-700" aria-hidden="true" />}
          <span className="truncate">
            {archived ? "Archived" : live ? "Active" : "Quiet"} · Created {formatRelative(room.created_at)}
          </span>
        </span>
        <button
          type="button"
          onClick={onEnter}
          disabled={joining || (full && !room.is_member) || (archived && !room.is_member)}
          className={cn("ml-auto h-8 shrink-0 px-3 text-xs", room.is_member ? "btn-ghost" : "btn-primary")}
        >
          {joining ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : room.is_member ? <>Open <ArrowRight className="h-3.5 w-3.5" /></> : full ? "Full" : "Join"}
        </button>
      </div>
    </article>
  );
}

function RoomGridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading rooms">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="card-surface p-4">
          <div className="flex items-start gap-3">
            <div className="skeleton h-9 w-9 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3.5 w-2/3" />
              <div className="skeleton h-3 w-1/3" />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-4/5" />
          </div>
          <div className="skeleton mt-5 h-1 w-full" />
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-8 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyRooms({ filtered, onClear, onCreate }: { filtered: boolean; onClear: () => void; onCreate: () => void }) {
  return (
    <div className="card-surface flex flex-col items-center justify-center border-dashed px-6 py-14 text-center">
      <span className="icon-box"><Users className="h-5 w-5" /></span>
      <h2 className="mt-4 text-base font-semibold text-white">{filtered ? "No rooms match your filters" : "No study rooms yet"}</h2>
      <p className="mt-1.5 max-w-sm text-sm text-neutral-400">
        {filtered
          ? "Try a different search or exam, or start a room for this topic yourself."
          : "Create the first room for your exam and invite classmates to study with you."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {filtered && <button type="button" onClick={onClear} className="btn-ghost">Clear filters</button>}
        <button type="button" onClick={onCreate} className="btn-primary"><Plus className="h-4 w-4" /> New room</button>
      </div>
    </div>
  );
}

function CreateRoomModal({ form, setForm, creating, onClose, onSubmit }: {
  form: typeof EMPTY_FORM;
  setForm: React.Dispatch<React.SetStateAction<typeof EMPTY_FORM>>;
  creating: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm animate-fade-in sm:items-center sm:p-4"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <form
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-room-title"
        className="room-modal-enter flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-line-strong bg-surface shadow-2xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">New study room</p>
            <h2 id="create-room-title" className="mt-1 text-lg font-semibold text-white">Create a room</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-neutral-500 transition hover:bg-surface-3 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="room-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <Field label="Room name" hint={`${form.name.length}/60`}>
            <input
              autoFocus
              required
              maxLength={60}
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              placeholder="e.g. Organic chemistry sprint"
              className="input-field"
            />
          </Field>
          <Field label="Description" hint={`${form.description.length}/280`}>
            <textarea
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              maxLength={280}
              rows={3}
              placeholder="What will this room focus on?"
              className="input-field resize-none"
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Exam">
              <ExamSelect value={form.exam_type} onChange={(examType) => setForm((current) => ({ ...current, exam_type: examType }))} />
            </Field>
            <Field label="Subject">
              <input
                value={form.subject}
                onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))}
                placeholder="Optional"
                className="input-field"
              />
            </Field>
          </div>
          <Field label="Visibility" as="div">
            <div className="flex flex-wrap gap-2">
              {[{ value: true, icon: Globe2, title: "Public", copy: "Anyone can find and join" }, { value: false, icon: Lock, title: "Private", copy: "Visible to members only" }].map(({ value, icon: Icon, title, copy }) => (
                <button
                  key={title}
                  type="button"
                  className="chip"
                  data-active={form.is_public === value}
                  aria-pressed={form.is_public === value}
                  title={copy}
                  onClick={() => setForm((current) => ({ ...current, is_public: value }))}
                >
                  <Icon className="h-3.5 w-3.5" /> {title}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-neutral-500">{form.is_public ? "Anyone preparing for this exam can find and join." : "Hidden from discovery. Only members can see it."}</p>
          </Field>
          <Field label="Capacity" as="div">
            <div className="flex flex-wrap gap-2">
              {CAPACITY_OPTIONS.map((size) => (
                <button
                  key={size}
                  type="button"
                  className="chip tabular"
                  data-active={form.max_members === size}
                  aria-pressed={form.max_members === size}
                  onClick={() => setForm((current) => ({ ...current, max_members: size }))}
                >
                  {size} members
                </button>
              ))}
            </div>
          </Field>
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">
          <button type="button" onClick={onClose} disabled={creating} className="btn-ghost">Cancel</button>
          <button type="submit" disabled={creating || !form.name.trim()} className="btn-primary">
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Create room
          </button>
        </footer>
      </form>
    </div>
  );
}

function Field({ label, hint, as = "label", children }: { label: string; hint?: string; as?: "label" | "div"; children: React.ReactNode }) {
  const Wrapper = as;
  return (
    <Wrapper className="block">
      <span className="mb-1.5 flex items-center text-xs font-medium text-neutral-300">
        {label}
        {hint && <span className="tabular ml-auto text-neutral-600">{hint}</span>}
      </span>
      {children}
    </Wrapper>
  );
}

function formatRelative(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(value).toLocaleDateString([], { month: "short", day: "numeric" });
}
