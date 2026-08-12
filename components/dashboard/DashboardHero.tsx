import type { ReactNode } from "react";

interface DashboardHeroProps {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  icon: ReactNode;
  actions?: ReactNode;
}

export function DashboardHero({ eyebrow, title, description, icon, actions }: DashboardHeroProps) {
  return (
    <section className="dashboard-hero">
      <div className="dashboard-hero-glow" aria-hidden="true" />
      <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
        <div className="flex min-w-0 items-start gap-4">
          <div className="dashboard-hero-icon">{icon}</div>
          <div>
            <p className="dashboard-eyebrow">{eyebrow}</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">{title}</h1>
            <div className="dashboard-description">{description}</div>
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}
