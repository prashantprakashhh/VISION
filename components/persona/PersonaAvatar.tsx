import Image from "next/image";
import { cn } from "@/lib/utils";

export function PersonaAvatar({ name, src, size = 40, className }: { name: string; src: string | null; size?: number; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line-strong bg-surface-3", className)}
      style={{ width: size, height: size }}
    >
      {src ? (
        <Image src={src} alt={name} width={size} height={size} unoptimized className="h-full w-full object-cover" />
      ) : (
        <span className="font-semibold text-brand-ink" style={{ fontSize: Math.max(11, size * 0.34) }}>{initials || "?"}</span>
      )}
    </span>
  );
}
