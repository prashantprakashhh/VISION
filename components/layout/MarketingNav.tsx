"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { VisionWordmark } from "@/components/brand/VisionMark";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/#product", label: "Product" },
  { href: "/#graph", label: "Knowledge graph" },
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

export function MarketingNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <header className={cn("sticky top-0 z-40 transition-colors duration-300", scrolled || open ? "topnav" : "border-b border-transparent")}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="shrink-0" onClick={() => setOpen(false)} aria-label="VISION home">
          <VisionWordmark />
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={cn(
                "link-underline text-[13px] font-medium transition-colors",
                pathname === item.href ? "text-white" : "text-neutral-400 hover:text-white",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/sign-in" className="hidden px-3 py-2 text-[13px] font-medium text-neutral-400 transition-colors hover:text-white sm:block">
            Sign in
          </Link>
          <Link href="/sign-up" className="btn-primary hidden min-h-0 px-3.5 py-2 text-[13px] sm:inline-flex">
            Get started <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg border border-line-strong p-2 text-neutral-300 transition-colors hover:border-line-hover hover:text-white md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-40 animate-fade-in bg-canvas md:hidden">
          <nav className="flex flex-col px-5 py-4" aria-label="Mobile">
            {NAV_ITEMS.map((item, i) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="animate-fade-up border-b border-line py-4 text-lg font-medium text-neutral-200"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-6 grid gap-3">
              <Link href="/sign-up" onClick={() => setOpen(false)} className="btn-primary py-3">Get started <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/sign-in" onClick={() => setOpen(false)} className="btn-ghost py-3">Sign in</Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
