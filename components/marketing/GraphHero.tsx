import type { CSSProperties } from "react";

/**
 * Static, CSS-animated slice of a learner's curriculum graph (CBSE Mathematics, Class 8 → 10).
 * Mastery is drawn as a ring; the red path is the diagnosed prerequisite chain behind a weak topic.
 */

type Node = { id: string; x: number; y: number; label: string; mastery: number; gap?: boolean };

const COLUMNS = [
  { x: 84, label: "CLASS 8" },
  { x: 280, label: "CLASS 9" },
  { x: 476, label: "CLASS 10" },
];

const NODES: Node[] = [
  { id: "lin", x: 84, y: 92, label: "Linear equations", mastery: 0.92 },
  { id: "exp", x: 84, y: 212, label: "Exponents", mastery: 0.84 },
  { id: "tri", x: 84, y: 332, label: "Triangles", mastery: 0.76 },
  { id: "poly", x: 280, y: 112, label: "Polynomials", mastery: 0.34, gap: true },
  { id: "coord", x: 280, y: 222, label: "Coordinate geometry", mastery: 0.71 },
  { id: "cong", x: 280, y: 332, label: "Congruence", mastery: 0.66 },
  { id: "quad", x: 476, y: 72, label: "Quadratic equations", mastery: 0.28, gap: true },
  { id: "ap", x: 476, y: 168, label: "Arithmetic progressions", mastery: 0.58 },
  { id: "trig", x: 476, y: 264, label: "Trigonometry", mastery: 0.62 },
  { id: "sim", x: 476, y: 356, label: "Similar triangles", mastery: 0.74 },
];

const EDGES: Array<[string, string, boolean?]> = [
  ["lin", "poly", true],
  ["exp", "poly"],
  ["lin", "coord"],
  ["tri", "cong"],
  ["tri", "trig"],
  ["poly", "quad", true],
  ["poly", "ap"],
  ["coord", "trig"],
  ["cong", "sim"],
  ["coord", "ap"],
];

const R = 13;
const CIRC = 2 * Math.PI * R;
const byId = new Map(NODES.map((n) => [n.id, n]));

function edgePath(a: Node, b: Node) {
  const x1 = a.x + R + 3;
  const x2 = b.x - R - 3;
  const mid = (x1 + x2) / 2;
  return `M${x1} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${x2} ${b.y}`;
}

export function GraphHero() {
  return (
    <div className="relative">
      <div className="pointer-events-none absolute -inset-10 bg-[radial-gradient(closest-side,rgba(215,25,32,0.14),transparent)]" />
      <div className="relative overflow-hidden rounded-2xl border border-line-strong bg-canvas-raised shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-brand animate-pulse-dot" />
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-400">Learner graph</span>
          </div>
          <span className="font-mono text-[11px] text-neutral-500">CBSE · Mathematics</span>
        </div>

        <div className="dot-bg relative">
          <svg viewBox="0 0 560 410" className="block h-auto w-full" role="img" aria-label="Prerequisite graph showing Polynomials as the root cause of a weak Quadratic equations score">
            {COLUMNS.map((c) => (
              <text key={c.label} x={c.x} y={28} textAnchor="middle" className="fill-neutral-600 font-mono text-[9.5px] tracking-[0.18em]">
                {c.label}
              </text>
            ))}

            {EDGES.map(([from, to, gap], i) => {
              const d = edgePath(byId.get(from)!, byId.get(to)!);
              return (
                <g key={`${from}-${to}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke={gap ? "#d71920" : "#2f2f2f"}
                    strokeWidth={gap ? 1.6 : 1.2}
                    className="edge-draw"
                    style={{ "--len": 260, "--delay": `${300 + i * 90}ms` } as CSSProperties}
                  />
                  {gap && <path d={d} fill="none" stroke="#ff4d52" strokeWidth={1.6} className="edge-flow opacity-70" />}
                </g>
              );
            })}

            {NODES.map((n, i) => (
              <g
                key={n.id}
                className="graph-node"
                style={{ "--delay": `${i * 60}ms`, transformOrigin: `${n.x}px ${n.y}px` } as CSSProperties}
              >
                {n.gap && <circle cx={n.x} cy={n.y} r={R + 9} fill="rgba(215,25,32,0.1)" className="graph-halo" />}
                <circle cx={n.x} cy={n.y} r={R} fill="#0a0a0a" stroke="#262626" strokeWidth={3} />
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={R}
                  fill="none"
                  stroke={n.gap ? "#ff4d52" : "#e5e5e5"}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeDasharray={`${CIRC * n.mastery} ${CIRC}`}
                  transform={`rotate(-90 ${n.x} ${n.y})`}
                />
                <text x={n.x} y={n.y + 3.5} textAnchor="middle" className={n.gap ? "fill-brand-ink font-mono text-[9px] font-semibold" : "fill-neutral-300 font-mono text-[9px]"}>
                  {Math.round(n.mastery * 100)}
                </text>
                <text x={n.x} y={n.y + R + 15} textAnchor="middle" className={n.gap ? "fill-white text-[10.5px] font-medium" : "fill-neutral-400 text-[10.5px]"}>
                  {n.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="grid gap-px border-t border-line bg-line sm:grid-cols-[1.2fr_1fr]">
          <div className="bg-canvas-raised px-4 py-3.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-brand-ink">Root cause found</p>
            <p className="mt-1.5 text-[13px] leading-5 text-neutral-300">
              <span className="text-white">Quadratic equations</span> is blocked by{" "}
              <span className="text-white">Polynomials</span> (Class 9, 34% mastery).
            </p>
          </div>
          <div className="bg-canvas-raised px-4 py-3.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-500">Next action</p>
            <p className="mt-1.5 text-[13px] leading-5 text-neutral-300">12-question remediation set, then retry the Class 10 topic.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
