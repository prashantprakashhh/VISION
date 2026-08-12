"use client";

import { MessageCircle, Trash2, Loader2, BookOpen, Zap, Star, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Persona } from "@/app/(student)/student/persona/page";
import Image from "next/image";

interface Props {
  persona: Persona;
  onChat: () => void;
  onDelete: () => void;
  deleting: boolean;
}

export function PersonaCard({ persona, onChat, onDelete, deleting }: Props) {
  const isSvg = persona.image_url?.includes("dicebear") || persona.image_url?.endsWith(".svg");

  return (
    <div className="card-interactive p-5 flex flex-col gap-4 relative group">
      {/* Delete button */}
      <button
        onClick={onDelete}
        disabled={deleting}
        className="absolute top-3 right-3 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500/10 text-white/25 hover:text-red-400/70 border border-transparent hover:border-red-500/20"
        title="Delete persona"
      >
        {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
      </button>

      {/* Avatar + Info */}
      <div className="flex items-start gap-3.5">
        <div className="relative shrink-0">
          <div className={cn(
            "w-16 h-16 rounded-2xl border border-white/10 overflow-hidden bg-white/[0.05]",
            "ring-1 ring-white/5"
          )}>
            {persona.image_url ? (
              isSvg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={persona.image_url} alt={persona.name} className="w-full h-full object-cover" />
              ) : (
                <Image
                  src={persona.image_url}
                  alt={persona.name}
                  width={64}
                  height={64}
                  className="w-full h-full object-cover"
                  unoptimized
                />
              )
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <User className="w-7 h-7 text-white/20" />
              </div>
            )}
          </div>
          {/* Type badge */}
          <div className={cn(
            "absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-[#111] flex items-center justify-center",
            persona.type === "FAMOUS" ? "bg-white/20" : "bg-white/10"
          )}>
            {persona.type === "FAMOUS" ? (
              <Star className="w-2.5 h-2.5 text-white/70" />
            ) : (
              <User className="w-2.5 h-2.5 text-white/50" />
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-white truncate">{persona.name}</h3>
          {persona.famous_field && (
            <p className="text-xs text-white/40 mt-0.5">{persona.famous_field}</p>
          )}
          <div className="flex items-center gap-1.5 mt-1.5">
            <BookOpen className="w-3 h-3" style={{ color: "rgba(79,126,248,0.50)" }} />
            <span className="text-xs" style={{ color: "rgba(200,208,240,0.38)" }}>{persona.teaching_style}</span>
          </div>
        </div>
      </div>

      {/* Description */}
      <p className="text-xs text-white/40 leading-relaxed line-clamp-3">{persona.description}</p>

      {/* Traits */}
      {persona.traits.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {persona.traits.slice(0, 4).map((trait) => (
            <span
              key={trait}
              className="text-[10px] px-2 py-0.5 rounded-full font-medium transition-colors"
              style={{
                border: "1px solid rgba(79,126,248,0.20)",
                background: "rgba(79,126,248,0.07)",
                color: "rgba(107,147,255,0.80)",
              }}
            >
              {trait}
            </span>
          ))}
          {persona.traits.length > 4 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ border: "1px solid rgba(79,126,248,0.12)", color: "rgba(79,126,248,0.40)" }}>
              +{persona.traits.length - 4}
            </span>
          )}
        </div>
      )}

      {/* Chat Button */}
      <button
        onClick={onChat}
        className="btn-primary w-full justify-center gap-2 py-2.5 text-xs mt-auto"
      >
        <MessageCircle className="w-3.5 h-3.5" />
        Start Learning
        <Zap className="w-3 h-3 ml-auto opacity-60" />
      </button>
    </div>
  );
}
