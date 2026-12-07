import type { CSSProperties } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { VisionWordmark } from "@/components/brand/VisionMark";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { cn } from "@/lib/utils";

type NodeKind = "mastered" | "neutral" | "gap" | "target";

const NODES: Record<string, { x: number; y: number; label: string; kind: NodeKind }> = {
  vectors: { x: 64, y: 58, label: "Vectors", kind: "mastered" },
  algebra: { x: 44, y: 160, label: "Algebra", kind: "mastered" },
  calculus: { x: 100, y: 250, label: "Calculus", kind: "gap" },
  kinematics: { x: 214, y: 132, label: "Kinematics", kind: "neutral" },
  newton: { x: 344, y: 60, label: "Newton’s laws", kind: "mastered" },
  momentum: { x: 244, y: 250, label: "Momentum", kind: "neutral" },
  energy: { x: 372, y: 196, label: "Work & energy", kind: "target" },
};

const EDGES: Array<[keyof typeof NODES, keyof typeof NODES, boolean]> = [
  ["vectors", "kinematics", false],
  ["algebra", "kinematics", false],
  ["kinematics", "newton", false],
  ["newton", "energy", false],
  ["calculus", "momentum", false],
  ["momentum", "energy", false],
  ["calculus", "kinematics", true],
  ["kinematics", "energy", true],
];

const POINTS = [
  "CBSE, ICSE and ISC, Class 1–12",
  "JEE, NEET, GATE, CAT and UPSC",
  "Cited AI tutoring grounded in your syllabus",
];

function KnowledgeGraphMotif() {
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-neutral-500">Learner graph · Physics</span>
        <span className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-neutral-500">
          <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand" />Live
        </span>
      </div>
      <div className="dot-bg px-2 py-3">
        <svg viewBox="0 0 420 290" className="h-auto w-full" role="img" aria-label="A knowledge graph tracing a weak topic back to a missing prerequisite">
          {EDGES.map(([from, to, highlight], index) => {
            const a = NODES[from];
            const b = NODES[to];
            const timing = { "--len": 100, "--delay": `${index * 90}ms` } as CSSProperties;
            return (
              <g key={`${from}-${to}`}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} pathLength={100} style={timing} strokeWidth={highlight ? 1.6 : 1} className={cn("edge-draw", highlight ? "stroke-brand" : "stroke-line-hover")} />
                {highlight && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={1.6} className="edge-flow stroke-brand-ink opacity-70" />}
              </g>
            );
          })}
          {Object.entries(NODES).map(([id, node]) => (
            <g key={id}>
              {(node.kind === "gap" || node.kind === "target") && <circle cx={node.x} cy={node.y} r={13} className="fill-brand/10 stroke-brand/40" strokeWidth={1} />}
              <circle
                cx={node.x}
                cy={node.y}
                r={node.kind === "target" ? 7 : 5.5}
                strokeWidth={1.5}
                className={cn(
                  node.kind === "mastered" && "fill-neutral-200 stroke-neutral-200",
                  node.kind === "neutral" && "fill-surface-3 stroke-line-hover",
                  node.kind === "gap" && "fill-canvas stroke-brand-ink",
                  node.kind === "target" && "fill-brand stroke-brand-ink",
                )}
              />
              <text x={node.x} y={node.y + 26} textAnchor="middle" className={cn("font-mono text-[10px]", node.kind === "gap" || node.kind === "target" ? "fill-neutral-200" : "fill-neutral-500")}>
                {node.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-[11.5px] text-neutral-500">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-neutral-200" />Mastered</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full border border-brand-ink" />Prerequisite gap</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />Weak topic</span>
      </figcaption>
    </figure>
  );
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string; mode?: string }>;
}) {
  const { callbackUrl, error, mode } = await searchParams;
  const oauthConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const signUp = mode === "sign-up";
  const safeCallback = callbackUrl?.startsWith("/") ? callbackUrl : "/onboarding";
  const switchHref = `${signUp ? "/sign-in" : "/sign-up"}${callbackUrl?.startsWith("/") ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`;

  return (
    <div className="relative min-h-screen overflow-hidden bg-canvas">
      <div className="pointer-events-none absolute -left-[20%] -top-[30%] h-[120%] w-[80%] bg-[radial-gradient(closest-side,var(--red-soft),transparent)]" aria-hidden />

      <div className="relative mx-auto grid min-h-screen max-w-6xl lg:grid-cols-[1.1fr_1fr]">
        <section className="relative flex flex-col px-5 pb-4 pt-6 sm:px-10 lg:justify-between lg:border-r lg:border-line lg:py-10">
          <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" aria-hidden />
          <Link href="/" className="relative w-fit" aria-label="VISION home">
            <VisionWordmark markClassName="h-7 w-8" />
          </Link>

          <div className="relative mt-10 hidden max-w-lg animate-fade-up lg:block">
            <p className="eyebrow eyebrow-red">Knowledge-graph exam preparation</p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.1] tracking-tight text-white xl:text-[2.75rem]">
              Know exactly what to study next.
            </h1>
            <p className="mt-4 text-[15px] leading-7 text-neutral-400">
              VISION maps every answer to the concepts behind it, traces weak scores back to missing prerequisites, and builds your next session around them.
            </p>
            <ul className="mt-6 space-y-2.5">
              {POINTS.map((point) => (
                <li key={point} className="flex items-center gap-3 text-sm text-neutral-300">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-[1px] bg-brand" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-10 hidden animate-fade-up lg:block [animation-delay:120ms]">
            <KnowledgeGraphMotif />
          </div>
        </section>

        <section className="relative flex items-start justify-center px-5 pb-12 pt-4 sm:px-10 lg:items-center lg:py-10">
          <div className="w-full max-w-sm animate-fade-up">
            <div className="mb-8 lg:hidden">
              <p className="eyebrow eyebrow-red">Knowledge-graph exam preparation</p>
              <p className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-white">Know exactly what to study next.</p>
            </div>

            <div className="card-surface p-6 shadow-[var(--shadow-lg)] sm:p-7">
              <h2 className="text-xl font-semibold tracking-tight text-white">{signUp ? "Create your account" : "Sign in to VISION"}</h2>
              <p className="mt-2 text-sm leading-6 text-neutral-400">
                {signUp
                  ? "Use your Google account to get started. Setup takes under a minute."
                  : "Continue with your Google account to open your workspace."}
              </p>

              {error && (
                <p role="alert" className="mt-5 rounded-xl border border-brand/40 bg-brand/5 px-4 py-3 text-[13px] leading-5 text-neutral-200">
                  Google sign-in could not be completed. Please try again.
                </p>
              )}

              {!oauthConfigured && (
                <p role="alert" className="mt-5 rounded-xl border border-dashed border-brand/40 px-4 py-3 text-[13px] leading-5 text-neutral-300">
                  Google OAuth is not configured. Add the client credentials to the environment and restart the app.
                </p>
              )}

              <div className="mt-6">
                <GoogleSignInButton configured={oauthConfigured} callbackUrl={safeCallback} />
              </div>

              <div className="mt-6 flex items-start gap-2.5 border-t border-line pt-5 text-xs leading-5 text-neutral-500">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
                <span>VISION never sees your Google password. Sessions are encrypted and HTTP-only, and you can revoke access from your Google account at any time.</span>
              </div>
            </div>

            <p className="mt-6 text-center text-[13px] text-neutral-500">
              {signUp ? "Already have an account?" : "New to VISION?"}{" "}
              <Link href={switchHref} className="link-underline font-medium text-neutral-200 hover:text-white">
                {signUp ? "Sign in" : "Create an account"}
              </Link>
            </p>
            <p className="mt-3 text-center text-[11.5px] leading-5 text-neutral-600">
              By continuing you agree to the{" "}
              <Link href="/terms" className="link-underline text-neutral-400 hover:text-white">Terms</Link> and{" "}
              <Link href="/privacy" className="link-underline text-neutral-400 hover:text-white">Privacy Policy</Link>.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
