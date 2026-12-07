"use client";

import { BarChart3, Bell, Bot, BrainCircuit, FilePlus2, Gauge, GraduationCap, Hash, LayoutDashboard, LibraryBig, LineChart, MoreHorizontal, PenLine, Settings2, Users, Waypoints, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { FocusLaunchButton } from "@/components/focus/FocusMode";
import { VisionWordmark } from "@/components/brand/VisionMark";
import { AccountMenu } from "@/components/auth/AccountMenu";

const NAV_ITEMS = {
  student: [
    { href: "/student/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/student/practice", label: "Practice", icon: PenLine },
    { href: "/student/coach", label: "Coach", icon: BrainCircuit },
    { href: "/student/graph", label: "Graph", icon: Waypoints },
    { href: "/student/scorecard", label: "Progress", icon: BarChart3 },
    { href: "/student/persona", label: "Tutors", icon: Bot },
    { href: "/student/study-rooms", label: "Rooms", icon: Hash },
  ],
  teacher: [
    { href: "/teacher/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/teacher/create", label: "Create", icon: FilePlus2 },
    { href: "/teacher/mocks", label: "Mocks", icon: LibraryBig },
    { href: "/teacher/graph", label: "Graph", icon: Waypoints },
    { href: "/teacher/students", label: "Students", icon: GraduationCap },
    { href: "/teacher/results", label: "Results", icon: LineChart },
  ],
  admin: [
    { href: "/admin/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/mocks", label: "Mocks", icon: LibraryBig },
    { href: "/admin/ai-updates", label: "AI", icon: Settings2 },
    { href: "/admin/analytics", label: "Analytics", icon: Gauge },
  ],
};

const MOBILE_PRIMARY = 4;

export function TopNav({ role }: { role: "student" | "teacher" | "admin" }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    fetch("/api/notifications?unreadOnly=true")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setUnread(d?.count ?? 0))
      .catch(() => {});
  }, []);

  useEffect(() => setMoreOpen(false), [pathname]);

  const navItems = NAV_ITEMS[role];
  const isActive = (href: string) => pathname === href || (href !== `/${role}/dashboard` && pathname.startsWith(href));
  const examMode = role === "student" && pathname.startsWith("/student/mock/");

  if (examMode) {
    return (
      <header className="topnav flex h-14 items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-3">
          <VisionWordmark compact markClassName="h-7 w-7" />
          <span className="h-4 w-px bg-line-strong" />
          <span className="text-sm font-medium text-white">Exam mode</span>
        </div>
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
          <span className="h-1.5 w-1.5 rounded-full bg-brand animate-pulse-dot" /> Autosave on
        </span>
      </header>
    );
  }

  const collapse = navItems.length > MOBILE_PRIMARY + 1;
  const primary = collapse ? navItems.slice(0, MOBILE_PRIMARY) : navItems;
  const overflow = collapse ? navItems.slice(MOBILE_PRIMARY) : [];
  const overflowActive = overflow.some(({ href }) => isActive(href));

  return (
    <>
      <header className="topnav flex h-16 items-center px-4 sm:px-8">
        <Link href={`/${role}/dashboard`} className="mr-4 flex shrink-0 items-center lg:mr-8" aria-label="VISION home">
          <VisionWordmark />
        </Link>

        <nav className="scrollbar-hide hidden flex-1 items-center gap-0.5 overflow-x-auto md:flex" aria-label={`${role} navigation`}>
          {navItems.map(({ href, label }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-medium transition-colors duration-200",
                  active ? "text-white" : "text-neutral-500 hover:bg-surface-2 hover:text-neutral-200",
                )}
              >
                {label}
                <span
                  className={cn(
                    "absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-brand transition-transform duration-300 ease-out-expo",
                    active ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-4">
          {role === "student" && <FocusLaunchButton compact />}
          <Link
            href={`/${role}/notifications`}
            className="relative rounded-lg border border-line-strong p-2 text-neutral-400 transition-colors hover:border-line-hover hover:text-white"
            aria-label={unread ? `${unread} unread notifications` : "Notifications"}
          >
            <Bell className="h-[18px] w-[18px]" />
            {unread > 0 && (
              <span className="tabular absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-white ring-2 ring-canvas">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
          <AccountMenu />
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 grid h-[4.5rem] border-t border-line bg-canvas/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
        style={{ gridTemplateColumns: `repeat(${primary.length + (collapse ? 1 : 0)}, minmax(0, 1fr))` }}
        aria-label={`${role} mobile navigation`}
      >
        {primary.map(({ href, label, icon: Icon }) => (
          <MobileTab key={href} href={href} label={label} icon={Icon} active={isActive(href)} />
        ))}
        {collapse && (
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={cn("relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors", overflowActive ? "text-white" : "text-neutral-500")}
          >
            {overflowActive && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-brand" />}
            <MoreHorizontal className="h-[18px] w-[18px]" />
            More
          </button>
        )}
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[60] md:hidden" role="dialog" aria-modal="true" aria-label="More navigation">
          <button type="button" className="absolute inset-0 animate-fade-in bg-black/70" onClick={() => setMoreOpen(false)} aria-label="Close" />
          <div className="absolute inset-x-0 bottom-0 animate-fade-up rounded-t-2xl border-t border-line-strong bg-surface px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="eyebrow">More</span>
              <button type="button" onClick={() => setMoreOpen(false)} className="rounded-lg p-1.5 text-neutral-400 hover:text-white" aria-label="Close menu">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-1">
              {overflow.map(({ href, label, icon: Icon }) => {
                const active = isActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn("flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors", active ? "bg-surface-3 text-white shadow-[inset_2px_0_0_#d71920]" : "text-neutral-300 hover:bg-surface-2")}
                  >
                    <Icon className={cn("h-4 w-4", active ? "text-brand-ink" : "text-neutral-500")} />
                    {label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MobileTab({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof Bell; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("relative flex min-w-0 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors", active ? "text-white" : "text-neutral-500 hover:text-neutral-300")}
    >
      {active && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-brand" />}
      <Icon className={cn("h-[18px] w-[18px]", active && "text-brand-ink")} />
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}
