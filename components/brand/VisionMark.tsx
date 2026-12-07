import { useId } from "react";
import { cn } from "@/lib/utils";

interface VisionMarkProps {
  className?: string;
  title?: string;
  animated?: boolean;
}

/**
 * The VISION mark: a "V" drawn as a tiny knowledge graph — two prerequisite
 * paths converging on one mastered concept, with a cross-link between them.
 */
export function VisionMark({ className, title = "VISION", animated = false }: VisionMarkProps) {
  const id = useId().replace(/:/g, "");
  const gloss = `${id}-gloss`;
  return (
    <svg viewBox="0 0 32 32" role="img" aria-label={title} className={cn("vision-mark", animated && "vision-mark-animated", className)} fill="none" xmlns="http://www.w3.org/2000/svg">
      <title>{title}</title>
      <defs>
        <linearGradient id={gloss} x1="6" y1="5" x2="24" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff4d52" />
          <stop offset="0.45" stopColor="#d71920" />
          <stop offset="1" stopColor="#a3070c" />
        </linearGradient>
      </defs>
      <path d="M5.5 7 16 25.5 26.5 7" stroke={`url(#${gloss})`} strokeWidth="3.4" strokeLinejoin="miter" strokeLinecap="square" />
      <path className="vision-link" d="M10.2 15.3h11.6" stroke="#d71920" strokeOpacity=".55" strokeWidth="1.3" strokeDasharray="2 2" />
      <circle cx="5.5" cy="7" r="2.6" fill="#0a0a0a" stroke="#ff4d52" strokeWidth="1.6" />
      <circle cx="26.5" cy="7" r="2.6" fill="#0a0a0a" stroke="#ff4d52" strokeWidth="1.6" />
      <circle className="vision-iris" cx="16" cy="25.5" r="3.1" fill="#d71920" stroke="#0a0a0a" strokeWidth="1" />
    </svg>
  );
}

export function VisionWordmark({ className, markClassName, compact = false }: { className?: string; markClassName?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <VisionMark className={cn("h-7 w-7 shrink-0", markClassName)} />
      {!compact && <span className="vision-wordmark text-[15px] font-semibold tracking-[0.2em] text-white">VISION</span>}
    </span>
  );
}
