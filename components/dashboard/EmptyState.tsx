import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Render without the card frame, for use inside an existing card. */
  bare?: boolean;
}

export function EmptyState({ icon: Icon, title, description, action, className, bare }: EmptyStateProps) {
  return (
    <div className={cn(!bare && "card-surface", "flex flex-col items-center px-6 py-12 text-center", className)}>
      <span className="icon-box"><Icon className="h-5 w-5" /></span>
      <h3 className="mt-4 text-base font-semibold text-white">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-6 text-white/50">{description}</p>
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
