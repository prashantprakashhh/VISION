"use client";

import { BarChart3, Bell, Bot, BrainCircuit, FilePlus2, Gauge, GraduationCap, Hash, LayoutDashboard, LibraryBig, LineChart, Settings2, Users } from "lucide-react";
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
    { href: "/student/coach", label: "Coach", icon: BrainCircuit },
    { href: "/student/scorecard", label: "Progress", icon: BarChart3 },
    { href: "/student/persona", label: "Tutors", icon: Bot },
    { href: "/student/study-rooms", label: "Rooms", icon: Hash },
  ],
  teacher: [
    { href: "/teacher/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/teacher/create", label: "Create", icon: FilePlus2 },
    { href: "/teacher/mocks", label: "Mocks", icon: LibraryBig },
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

export function TopNav({ role }: { role: "student" | "teacher" | "admin" }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    fetch("/api/notifications?unreadOnly=true")
      .then((r) => r.json())
      .then((d) => setUnread(d.count ?? 0))
      .catch(() => {});
  }, []);

  const navItems = NAV_ITEMS[role];
  const examMode = role === "student" && pathname.startsWith("/student/mock/");

  if (examMode) {
    return (
      <header className="topnav flex h-16 items-center justify-between px-4 sm:px-8">
        <div className="flex items-center gap-2"><VisionWordmark compact markClassName="h-10 w-12" /><span className="text-sm font-bold text-white">Exam Mode</span></div>
        <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest text-emerald-300/70"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Autosave on</span>
      </header>
    );
  }

  return (
    <>
    <header className="topnav flex h-16 items-center px-4 sm:px-8">
      {/* Logo */}
      <Link
        href={`/${role}/dashboard`}
        className="group mr-4 flex shrink-0 items-center gap-2 lg:mr-10"
      >
        <VisionWordmark />
      </Link>

      {/* Nav links */}
      <nav className="scrollbar-hide hidden flex-1 items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-white/[0.03] p-1 md:flex" aria-label={`${role} navigation`}>
        {navItems.map(({ href, label }) => {
          const active =
            pathname === href ||
            (href !== `/${role}/dashboard` && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "relative rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-all duration-200",
                active
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-white/48 hover:bg-white/[0.06] hover:text-white"
              )}
              aria-current={active ? "page" : undefined}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Right: bell + user */}
      <div className="ml-4 flex items-center gap-2">
        {role === "student" && <FocusLaunchButton compact />}
        <Link
          href={`/${role}/notifications`}
          className="group relative rounded-xl border border-white/10 bg-white/[0.03] p-2 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07]"
          aria-label={unread ? `${unread} unread notifications` : "Notifications"}
        >
          <Bell className="h-[18px] w-[18px] text-white/45 transition-colors group-hover:text-white" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#f43f5e] px-1 text-[9px] font-bold text-white shadow-[0_0_12px_rgba(244,63,94,0.75)]">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
        <AccountMenu />
      </div>
    </header>
    <nav className="fixed inset-x-0 bottom-0 z-50 grid h-[4.5rem] grid-cols-5 border-t border-white/10 bg-[#0c0507]/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl md:hidden" aria-label={`${role} mobile navigation`}>
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== `/${role}/dashboard` && pathname.startsWith(href));
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold transition-all", active ? "text-[#fb7185]" : "text-white/35 hover:text-white/70")}>
            <Icon className={cn("h-4 w-4", active && "scale-110 drop-shadow-[0_0_10px_rgba(244,63,94,0.7)]")} />
            <span className="max-w-full truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
    </>
  );
}
