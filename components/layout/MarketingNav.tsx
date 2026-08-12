import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MobileNav } from "@/components/MobileNav";
import { VisionWordmark } from "@/components/brand/VisionMark";

const NAV_ITEMS = [
  { href: "/pricing", label: "Pricing", key: "pricing" },
  { href: "/about", label: "About", key: "about" },
  { href: "/contact", label: "Contact", key: "contact" },
  { href: "/ai-transparency", label: "AI", key: "ai" },
];

export function MarketingNav({ currentPage = "home" }: { currentPage?: string }) {
  return (
    <nav className="topnav">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2 text-base font-bold tracking-tight text-white">
          <VisionWordmark markClassName="h-9 w-11" />
        </Link>

        <div className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1 md:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                currentPage === item.key
                  ? "bg-white text-slate-950"
                  : "text-white/52 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link href="/sign-in" className="hidden rounded-lg px-4 py-2 text-sm font-medium text-white/55 transition-colors hover:text-white sm:block">
            Sign In
          </Link>
          <Link href="/sign-up" className="btn-primary hidden px-4 py-2 sm:inline-flex">
            Get Started <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <MobileNav currentPage={currentPage} />
        </div>
      </div>
    </nav>
  );
}