import { cn } from "@/lib/utils";
import { useId } from "react";

interface VisionMarkProps {
  className?: string;
  title?: string;
  animated?: boolean;
}

export function VisionMark({ className, title = "VISION", animated = true }: VisionMarkProps) {
  const instanceId = useId().replace(/:/g, "");
  const eyeGradient = `${instanceId}-eye`;
  const irisGradient = `${instanceId}-iris`;
  const glowFilter = `${instanceId}-glow`;
  return (
    <svg
      viewBox="10 10 64 64"
      role="img"
      aria-label={title}
      className={cn("vision-mark overflow-visible", animated && "vision-mark-animated", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title>{title}</title>
      <defs>
        <radialGradient id={eyeGradient} cx="42" cy="42" r="39" gradientUnits="userSpaceOnUse">
          <stop offset="0.35" stopColor="#FFE4E6" />
          <stop offset="0.72" stopColor="#FB7185" />
          <stop offset="1" stopColor="#E11D48" />
        </radialGradient>
        <radialGradient id={irisGradient} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(42 42) rotate(90) scale(16)">
          <stop stopColor="#FFF1F2" />
          <stop offset="0.18" stopColor="#FDA4AF" />
          <stop offset="0.52" stopColor="#F43F5E" />
          <stop offset="1" stopColor="#9F1239" />
        </radialGradient>
        <filter id={glowFilter} x="-35%" y="-35%" width="170%" height="170%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="2.7" result="blur" />
          <feColorMatrix in="blur" type="matrix" values="0 0 0 0 1 0 0 0 0 0.12 0 0 0 0 0.22 0 0 0 .76 0" />
          <feBlend in="SourceGraphic" />
        </filter>
      </defs>

      <g className="vision-eye-orbits">
        <path
          d="M16 42C22.5 30.5 31.2 24.7 42 24.7C52.8 24.7 61.5 30.5 68 42C61.5 53.5 52.8 59.3 42 59.3C31.2 59.3 22.5 53.5 16 42Z"
          stroke={`url(#${eyeGradient})`}
          strokeWidth="2.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 42C22.5 30.5 31.2 24.7 42 24.7C52.8 24.7 61.5 30.5 68 42C61.5 53.5 52.8 59.3 42 59.3C31.2 59.3 22.5 53.5 16 42Z"
          transform="rotate(60 42 42)"
          stroke={`url(#${eyeGradient})`}
          strokeWidth="2.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 42C22.5 30.5 31.2 24.7 42 24.7C52.8 24.7 61.5 30.5 68 42C61.5 53.5 52.8 59.3 42 59.3C31.2 59.3 22.5 53.5 16 42Z"
          transform="rotate(120 42 42)"
          stroke={`url(#${eyeGradient})`}
          strokeWidth="2.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      <g className="vision-iris" filter={`url(#${glowFilter})`}>
        <circle cx="42" cy="42" r="12.5" fill="#2A050D" stroke="#FB7185" strokeOpacity=".8" strokeWidth="1" />
        <circle cx="42" cy="42" r="11.1" fill={`url(#${irisGradient})`} />
        <circle className="vision-aperture-ring" cx="42" cy="42" r="8.4" stroke="#FFE4E6" strokeOpacity=".58" strokeWidth=".75" strokeDasharray="2.1 2.8" />
        <circle cx="42" cy="42" r="4.9" fill="#090204" stroke="#FB7185" strokeOpacity=".68" strokeWidth=".85" />
        <circle cx="42" cy="42" r="1.3" fill="#F43F5E" />
      </g>
    </svg>
  );
}

export function VisionWordmark({ className, markClassName, compact = false }: { className?: string; markClassName?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <VisionMark className={cn("h-10 w-12 shrink-0", markClassName)} />
      {!compact && <span className="vision-wordmark text-base font-black tracking-[0.16em] text-white">VIS<span>ION</span></span>}
    </span>
  );
}
