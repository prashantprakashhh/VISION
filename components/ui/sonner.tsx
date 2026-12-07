"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react";

const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="dark"
    className="toaster group"
    icons={{
      success: <CircleCheckIcon className="size-4 text-white" />,
      info: <InfoIcon className="size-4 text-neutral-400" />,
      warning: <TriangleAlertIcon className="size-4 text-brand-ink" />,
      error: <OctagonXIcon className="size-4 text-brand-ink" />,
      loading: <Loader2Icon className="size-4 animate-spin text-neutral-400" />,
    }}
    style={
      {
        "--normal-bg": "var(--surface-2)",
        "--normal-text": "var(--fg)",
        "--normal-border": "var(--line-strong)",
        "--border-radius": "12px",
      } as React.CSSProperties
    }
    toastOptions={{
      classNames: {
        toast: "font-sans text-[13px] shadow-[var(--shadow-lg)]",
        title: "!font-medium",
        description: "!text-neutral-400",
        error: "!border-brand/40 !shadow-[inset_2px_0_0_var(--red)]",
        warning: "!border-brand/40",
        actionButton: "!bg-brand !text-white",
        cancelButton: "!bg-surface-3 !text-neutral-300",
      },
    }}
    {...props}
  />
);

export { Toaster };
