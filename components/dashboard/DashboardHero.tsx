import type { ReactNode } from "react";

interface DashboardHeroProps {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  icon: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}

export function DashboardHero({ eyebrow, title, description, icon, actions, children }: DashboardHeroProps) {
  return (
    <section className="dashboard-hero">
      <div className="dashboard-hero-glow" aria-hidden="true" />
      <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="flex min-w-0 items-start gap-4">
          <div className="dashboard-hero-icon">{icon}</div>
          <div className="min-w-0">
            <p className="dashboard-eyebrow">{eyebrow}</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl">{title}</h1>
            <div className="dashboard-description">{description}</div>
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children ? <div className="relative mt-6 border-t border-line pt-6">{children}</div> : null}
    </section>
  );
}
