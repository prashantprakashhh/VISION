"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Download, Loader2, Search, X } from "lucide-react";
import { ExamSelect } from "@/components/curriculum/ExamPicker";
import type { GraphEdge, GraphNode, GraphView } from "@/lib/graph-view";
import { conceptIri } from "@/lib/rdf";
import { cn } from "@/lib/utils";

type Role = "student" | "teacher" | "admin";

const NODE_H = 38;
const ROW = NODE_H + 10;
const MAX_SIDE = 22;
const MIN_WIDTH = 820;

const RULE_LABEL: Record<string, string> = {
  CATALOG: "Syllabus",
  CURATED: "Curated",
  ONTOLOGY: "Ontology",
  "RULE:VERTICAL_PROGRESSION": "Vertical progression",
  "RULE:FAMILY_PREREQUISITE": "Concept family",
  "RULE:CROSS_BOARD_ALIGNMENT": "Cross-board alignment",
  "RULE:KEYWORD_CLASSIFIER": "Classifier",
};

type Placed = GraphNode & { x: number; y: number; column: "left" | "center" | "right" };

function shortExam(node: GraphNode) {
  return node.board && node.grade ? `${node.board} ${node.grade}` : node.examName;
}

/** Sugiyama-lite: the centre column keeps syllabus order; side columns sit at the barycentre of their neighbours. */
function placeSide(candidates: Array<{ node: GraphNode; anchors: number[]; weight: number }>) {
  const ranked = [...candidates].sort((left, right) => right.weight - left.weight).slice(0, MAX_SIDE);
  const desired = ranked.map((item) => ({ node: item.node, y: item.anchors.reduce((sum, value) => sum + value, 0) / item.anchors.length })).sort((left, right) => left.y - right.y);
  let cursor = -Infinity;
  return {
    placed: desired.map((item) => {
      const y = Math.max(item.y, cursor + ROW);
      cursor = y;
      return { node: item.node, y };
    }),
    hidden: candidates.length - ranked.length,
  };
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(960);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(MIN_WIDTH, Math.round(entry.contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function CurriculumExplorer({ initialView, role }: { initialView: GraphView; role: Role }) {
  const [view, setView] = useState(initialView);
  const [loading, setLoading] = useState(false);
  const [subject, setSubject] = useState(initialView.subjects[0] ?? "General");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [trail, setTrail] = useState<Array<{ examId: string; nodeId: string | null }>>([]);
  const [wrapRef, width] = useWidth<HTMLDivElement>();

  const loadExam = useCallback(async (examId: string, focusId: string | null = null) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/graph?exam=${encodeURIComponent(examId)}`);
      if (!response.ok) throw new Error("Could not load graph");
      const next: GraphView = await response.json();
      const focus = focusId ? next.nodes.find((node) => node.id === focusId) : null;
      setView(next);
      setSubject(focus?.subject ?? next.subjects[0] ?? "General");
      setSelectedId(focus?.id ?? null);
      setQuery("");
    } finally {
      setLoading(false);
    }
  }, []);

  function jumpTo(node: GraphNode) {
    if (node.examId === view.exam.id) {
      setSubject(node.subject ?? "General");
      setSelectedId(node.id);
      setQuery("");
      return;
    }
    setTrail((current) => [...current.slice(-7), { examId: view.exam.id, nodeId: selectedId }]);
    void loadExam(node.examId, node.id);
  }

  function goBack() {
    const previous = trail.at(-1);
    if (!previous) return;
    setTrail((current) => current.slice(0, -1));
    void loadExam(previous.examId, previous.nodeId);
  }

  const byId = useMemo(() => new Map([...view.nodes, ...view.external].map((node) => [node.id, node])), [view]);

  const layout = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const center = needle ? view.nodes.filter((node) => node.label.toLowerCase().includes(needle)).slice(0, 40) : view.nodes.filter((node) => (node.subject ?? "General") === subject);
    const centerIds = new Set(center.map((node) => node.id));
    const columnWidth = Math.min(280, Math.round(width * 0.27));
    const xCenter = Math.round((width - columnWidth) / 2);
    const xRight = width - columnWidth;
    const centerY = new Map(center.map((node, index) => [node.id, index * ROW]));

    const prerequisites = view.edges.filter((edge) => edge.relation === "PREREQUISITE_OF");
    const gather = (side: "left" | "right") => {
      const candidates = new Map<string, { node: GraphNode; anchors: number[]; weight: number }>();
      for (const edge of prerequisites) {
        const [outside, inside] = side === "left" ? [edge.from, edge.to] : [edge.to, edge.from];
        if (!centerIds.has(inside) || centerIds.has(outside)) continue;
        const node = byId.get(outside);
        if (!node) continue;
        const entry = candidates.get(outside) ?? { node, anchors: [], weight: 0 };
        entry.anchors.push(centerY.get(inside)!);
        entry.weight += edge.confidence;
        candidates.set(outside, entry);
      }
      return [...candidates.values()];
    };

    const leftSide = placeSide(gather("left"));
    const leftIds = new Set(leftSide.placed.map((item) => item.node.id));
    const rightSide = placeSide(gather("right").filter((item) => !leftIds.has(item.node.id)));

    const placed: Placed[] = [
      ...leftSide.placed.map(({ node, y }) => ({ ...node, x: 0, y, column: "left" as const })),
      ...center.map((node) => ({ ...node, x: xCenter, y: centerY.get(node.id)!, column: "center" as const })),
      ...rightSide.placed.map(({ node, y }) => ({ ...node, x: xRight, y, column: "right" as const })),
    ];
    const position = new Map(placed.map((node) => [node.id, node]));
    const edges = prerequisites.filter((edge) => position.has(edge.from) && position.has(edge.to));
    const height = Math.max(NODE_H, ...placed.map((node) => node.y + NODE_H)) + 8;

    return { placed, position, edges, height, columnWidth, hidden: { left: leftSide.hidden, right: rightSide.hidden } };
  }, [view, subject, query, width, byId]);

  const active = hoverId ?? selectedId;
  const lit = useMemo(() => {
    if (!active) return null;
    // Upstream closure through visible prerequisites: the learning path into the active topic.
    const nodes = new Set([active]);
    const frontier = [active];
    while (frontier.length) {
      const target = frontier.pop()!;
      for (const edge of layout.edges) {
        if (edge.to === target && !nodes.has(edge.from)) {
          nodes.add(edge.from);
          frontier.push(edge.from);
        }
      }
    }
    const edges = new Set(layout.edges.filter((edge) => (nodes.has(edge.to) && nodes.has(edge.from)) || edge.from === active).map((edge) => `${edge.from}>${edge.to}`));
    for (const edge of layout.edges) if (edge.from === active) nodes.add(edge.to);
    return { nodes, edges };
  }, [active, layout.edges]);

  const selected = selectedId ? byId.get(selectedId) ?? null : null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pathFor = (edge: GraphEdge) => {
    const from = layout.position.get(edge.from)!;
    const to = layout.position.get(edge.to)!;
    const w = layout.columnWidth;
    const y1 = from.y + NODE_H / 2;
    const y2 = to.y + NODE_H / 2;
    if (from.column === to.column) {
      // Same-column dependency: arc out from the right edge.
      const x = from.x + w;
      const bulge = Math.min(64, 16 + Math.abs(y2 - y1) * 0.18);
      return `M ${x} ${y1} C ${x + bulge} ${y1}, ${x + bulge} ${y2}, ${x} ${y2}`;
    }
    const [x1, x2] = from.x < to.x ? [from.x + w, to.x] : [from.x, to.x + w];
    const dx = (x2 - x1) / 2;
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  };

  const drawKey = `${view.exam.id}:${subject}:${query}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="animate-fade-up">
          <p className="eyebrow eyebrow-red">Knowledge graph</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{view.exam.name}</h1>
          <p className="mt-1.5 font-mono text-[11.5px] tabular-nums text-neutral-500">
            {view.stats.topics} topics · {view.stats.prerequisites} prerequisite edges · {view.stats.alignments} alignments · {view.stats.families} concept families
            {view.audience !== "NONE" && ` · ${view.stats.assessed} assessed`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {trail.length > 0 && (
            <button type="button" onClick={goBack} className="btn-ghost px-3 py-2 text-[13px]">
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          )}
          <ExamSelect
            value={view.exam.id}
            onChange={(examId) => {
              setTrail([]);
              void loadExam(examId);
            }}
            className="h-9 min-h-0 w-56 py-0 text-[13px]"
          />
          <a href={`/api/graph/export?exam=${view.exam.id}&format=ttl`} className="btn-ghost px-3 py-2 text-[13px]" title="SKOS + PROV-O as Turtle">
            <Download className="h-3.5 w-3.5" /> Turtle
          </a>
          <a href={`/api/graph/export?exam=${view.exam.id}&format=jsonld`} className="btn-ghost px-3 py-2 text-[13px]" title="SKOS + PROV-O as JSON-LD">
            JSON-LD
          </a>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
          {view.subjects.map((option) => (
            <button
              key={option}
              type="button"
              className="chip shrink-0"
              data-active={!query && subject === option}
              onClick={() => {
                setSubject(option);
                setQuery("");
                setSelectedId(null);
              }}
            >
              {option}
            </button>
          ))}
        </div>
        <label className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a topic" className="input-field h-9 min-h-0 pl-9 text-[13px]" />
        </label>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card-surface relative overflow-hidden">
          <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative grid grid-cols-3 border-b border-line px-5 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-neutral-500">
            <span>Builds on{layout.hidden.left ? ` · +${layout.hidden.left}` : ""}</span>
            <span className="truncate text-center text-neutral-300">{query ? `Matches · ${query}` : subject}</span>
            <span className="text-right">Unlocks{layout.hidden.right ? ` · +${layout.hidden.right}` : ""}</span>
          </div>

          <div className="relative overflow-x-auto p-5">
            {loading && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/50">
                <Loader2 className="h-5 w-5 animate-spin text-brand" />
              </div>
            )}
            <div ref={wrapRef} className="relative" style={{ minWidth: MIN_WIDTH, height: layout.height }}>
              <svg key={drawKey} className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={layout.height} aria-hidden>
                {layout.edges.map((edge, index) => {
                  const key = `${edge.from}>${edge.to}`;
                  const on = lit?.edges.has(key) ?? false;
                  const d = pathFor(edge);
                  return (
                    <g key={key}>
                      <path
                        d={d}
                        pathLength={1}
                        fill="none"
                        className="edge-draw transition-[stroke,opacity] duration-300"
                        style={{ ["--len" as string]: 1, ["--delay" as string]: `${Math.min(index * 18, 500)}ms`, stroke: on ? "var(--red)" : "#3a3a3a", opacity: lit && !on ? 0.18 : on ? 1 : 0.75 }}
                        strokeWidth={on ? 1.75 : 1 + edge.confidence * 0.5}
                      />
                      {on && <path d={d} fill="none" stroke="#ff4d52" strokeWidth={1.25} className="edge-flow" opacity={0.8} />}
                    </g>
                  );
                })}
              </svg>

              {layout.placed.map((node, index) => {
                const isActive = node.id === selectedId;
                const dim = lit !== null && !lit.nodes.has(node.id);
                const gap = node.mastery !== null && node.mastery < 0.4;
                return (
                  <button
                    key={`${drawKey}:${node.id}`}
                    type="button"
                    onClick={() => setSelectedId(isActive ? null : node.id)}
                    onDoubleClick={() => node.column !== "center" && jumpTo(node)}
                    onMouseEnter={() => setHoverId(node.id)}
                    onMouseLeave={() => setHoverId(null)}
                    onFocus={() => setHoverId(node.id)}
                    onBlur={() => setHoverId(null)}
                    title={node.label}
                    className={cn(
                      "absolute flex animate-fade-up items-center gap-2 overflow-hidden rounded-lg border px-3 text-left transition-[border-color,background-color,opacity] duration-200",
                      isActive ? "border-brand bg-[#1a0607]" : node.column === "center" ? "border-line-strong bg-surface-2 hover:border-line-hover" : "border-dashed border-line-strong bg-black hover:border-line-hover",
                      dim && "opacity-30",
                    )}
                    style={{ left: node.x, top: node.y, width: layout.columnWidth, height: NODE_H, animationDelay: `${Math.min(index * 12, 400)}ms` }}
                  >
                    {gap && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-label="Gap" />}
                    <span className={cn("min-w-0 flex-1 truncate text-[12.5px]", node.column === "center" ? "text-neutral-100" : "text-neutral-400")}>{query && node.column === "center" ? node.label : node.topic}</span>
                    {node.column !== "center" && <span className="max-w-[40%] shrink-0 truncate font-mono text-[10px] text-neutral-500">{node.examId === view.exam.id ? node.subject : shortExam(node)}</span>}
                    {node.mastery !== null && (
                      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.06]">
                        <span className={cn("block h-full", gap ? "bg-brand" : "bg-neutral-200")} style={{ width: `${Math.max(4, node.mastery * 100)}%` }} />
                      </span>
                    )}
                  </button>
                );
              })}

              {!layout.placed.length && <p className="absolute inset-0 flex items-center justify-center text-sm text-neutral-500">No topics match.</p>}
            </div>
          </div>

          <div className="relative flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-5 py-3 text-[11px] text-neutral-500">
            <span className="flex items-center gap-2">
              <svg width="22" height="6" aria-hidden><path d="M0 3 H22" stroke="#3a3a3a" strokeWidth="1.5" /></svg>Prerequisite
            </span>
            <span className="flex items-center gap-2">
              <svg width="22" height="6" aria-hidden><path d="M0 3 H22" stroke="var(--red)" strokeWidth="1.75" /></svg>Learning path
            </span>
            <span className="flex items-center gap-2"><span className="h-[2px] w-5 bg-neutral-200" />Mastery</span>
            <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Gap under 40%</span>
            <span className="flex items-center gap-2"><span className="h-3 w-5 rounded border border-dashed border-line-hover" />Other class · double-click to open</span>
          </div>
        </div>

        <ConceptPanel key={selected?.id ?? "empty"} node={selected} view={view} byId={byId} role={role} onJump={jumpTo} onClose={() => setSelectedId(null)} />
      </div>
    </div>
  );
}

function ConceptPanel({ node, view, byId, role, onJump, onClose }: { node: GraphNode | null; view: GraphView; byId: Map<string, GraphNode>; role: Role; onJump: (node: GraphNode) => void; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  if (!node) {
    return (
      <aside className="card-surface p-5 xl:sticky xl:top-6">
        <p className="section-title">Concept</p>
        <p className="text-[13px] leading-relaxed text-neutral-400">
          Select a topic to see what it builds on, what it unlocks and where the same idea is taught on other boards. Hover to trace the learning path.
        </p>
        <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[12px]">
          <div className="flex justify-between"><dt className="text-neutral-500">Vocabulary</dt><dd className="font-mono text-neutral-300">SKOS · PROV-O</dd></div>
          <div className="flex justify-between"><dt className="text-neutral-500">Constraints</dt><dd><a href="/ontology/vision-shapes.ttl" className="font-mono text-neutral-300 hover:text-white">SHACL ↗</a></dd></div>
          <div className="flex justify-between"><dt className="text-neutral-500">Ontology</dt><dd><a href="/ontology/vision.ttl" className="font-mono text-neutral-300 hover:text-white">vision.ttl ↗</a></dd></div>
        </dl>
      </aside>
    );
  }

  const incoming = view.edges.filter((edge) => edge.to === node.id && edge.relation === "PREREQUISITE_OF");
  const outgoing = view.edges.filter((edge) => edge.from === node.id && edge.relation === "PREREQUISITE_OF");
  const aligned = view.edges.filter((edge) => edge.relation !== "PREREQUISITE_OF" && (edge.from === node.id || edge.to === node.id));
  const iri = conceptIri(node.id);
  const query = `exam=${node.examId}&topic=${encodeURIComponent(node.label)}`;
  const actionHref = role === "student" ? `/student/practice?${query}` : role === "teacher" ? `/teacher/create/web?${query}` : null;

  const list = (title: string, edges: GraphEdge[], pick: (edge: GraphEdge) => string) =>
    edges.length > 0 && (
      <div>
        <p className="eyebrow mb-2">
          {title} · {edges.length}
        </p>
        <ul className="space-y-0.5">
          {[...edges]
            .sort((left, right) => right.confidence - left.confidence)
            .map((edge) => {
              const other = byId.get(pick(edge));
              if (!other) return null;
              return (
                <li key={`${edge.from}>${edge.to}>${edge.relation}`}>
                  <button type="button" onClick={() => onJump(other)} className="group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-surface-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] text-neutral-200 group-hover:text-white">{other.topic}</span>
                      <span className="block truncate text-[10.5px] text-neutral-500">
                        {other.examId === node.examId ? other.subject : `${shortExam(other)} · ${other.subject ?? ""}`} · {RULE_LABEL[edge.source] ?? edge.source}
                      </span>
                    </span>
                    <span className="font-mono text-[10.5px] tabular-nums text-neutral-500" title="Confidence">
                      {edge.confidence.toFixed(2)}
                    </span>
                  </button>
                </li>
              );
            })}
        </ul>
      </div>
    );

  return (
    <aside className="card-surface animate-scale-in space-y-5 p-5 xl:sticky xl:top-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">
            {shortExam(node)} · {node.subject}
          </p>
          <h2 className="mt-1.5 text-lg font-semibold leading-snug text-white">{node.topic}</h2>
          {node.family && <p className="mt-2 inline-flex items-center rounded-md border border-line-strong px-2 py-0.5 font-mono text-[10.5px] text-neutral-400">broadMatch → {node.family}</p>}
        </div>
        <button type="button" onClick={onClose} className="rounded-md p-1 text-neutral-500 transition-colors hover:bg-surface-3 hover:text-white" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>

      {view.audience !== "NONE" && (
        <div className="rounded-xl border border-line bg-black/40 p-3.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[12px] text-neutral-500">{view.audience === "CLASS" ? "Class mastery" : "Your mastery"}</span>
            <span className={cn("font-mono text-xl tabular-nums", node.mastery === null ? "text-neutral-600" : node.mastery < 0.4 ? "text-brand-ink" : "text-white")}>{node.mastery === null ? "—" : `${Math.round(node.mastery * 100)}%`}</span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-3">
            <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out-expo", node.mastery !== null && node.mastery < 0.4 ? "bg-brand" : "bg-neutral-200")} style={{ width: `${(node.mastery ?? 0) * 100}%` }} />
          </div>
          <p className="mt-2 text-[11px] text-neutral-500">
            {node.mastery === null ? "Not assessed yet." : `${node.evidence} responses${view.audience === "CLASS" ? ` from ${node.learners} learner${node.learners === 1 ? "" : "s"}` : ""}.`}
          </p>
        </div>
      )}

      {list("Builds on", incoming, (edge) => edge.from)}
      {list("Unlocks", outgoing, (edge) => edge.to)}
      {list("Equivalent elsewhere", aligned, (edge) => (edge.from === node.id ? edge.to : edge.from))}
      {!incoming.length && !outgoing.length && !aligned.length && <p className="text-[12.5px] text-neutral-500">No derived relations for this topic yet.</p>}

      <div className="space-y-2 border-t border-line pt-4">
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(iri);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          }}
          className="flex w-full items-center gap-2 rounded-md border border-line px-2.5 py-1.5 text-left font-mono text-[10.5px] text-neutral-500 transition-colors hover:border-line-hover hover:text-neutral-300"
          title="Copy IRI"
        >
          <span className="min-w-0 flex-1 truncate">{iri}</span>
          {copied ? <Check className="h-3 w-3 text-brand-ink" /> : <Copy className="h-3 w-3" />}
        </button>
        {actionHref && (
          <Link href={actionHref} className="btn-primary w-full justify-center py-2 text-[13px]">
            {role === "student" ? "Practice this topic" : "Create a mock on this topic"}
          </Link>
        )}
      </div>
    </aside>
  );
}
