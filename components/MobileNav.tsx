"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";

interface MobileNavProps {
  currentPage?: string;
}

export function MobileNav({ currentPage }: MobileNavProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden rounded-lg border border-white/10 bg-white/[0.03] p-2 text-white/65 transition-colors hover:border-white/20 hover:text-white"
        aria-label="Toggle menu"
      >
        {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Mobile Menu Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Mobile Menu */}
      <div
        className={`fixed right-0 top-0 z-50 h-full w-72 border-l border-white/10 bg-[#080b13]/95 shadow-2xl backdrop-blur-2xl transition-transform duration-300 md:hidden ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex flex-col p-6 gap-6">
          {/* Close button */}
          <button
            onClick={() => setIsOpen(false)}
            className="self-end rounded-lg border border-white/10 bg-white/[0.03] p-2 text-white/65 transition-colors hover:border-white/20 hover:text-white"
            aria-label="Close menu"
          >
            <X className="w-6 h-6" />
          </button>

          {/* Nav Links */}
          <nav className="flex flex-col gap-4">
            <Link
              href="/"
              onClick={() => setIsOpen(false)}
              className={`text-base font-medium py-2 px-3 rounded-lg transition-colors ${
                currentPage === "home"
                  ? "bg-white text-slate-950"
                  : "text-white/65 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              Home
            </Link>
            <Link
              href="/pricing"
              onClick={() => setIsOpen(false)}
              className={`text-base font-medium py-2 px-3 rounded-lg transition-colors ${
                currentPage === "pricing"
                  ? "bg-white text-slate-950"
                  : "text-white/65 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              Pricing
            </Link>
            <Link
              href="/about"
              onClick={() => setIsOpen(false)}
              className={`text-base font-medium py-2 px-3 rounded-lg transition-colors ${
                currentPage === "about"
                  ? "bg-white text-slate-950"
                  : "text-white/65 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              About Us
            </Link>
            <Link
              href="/contact"
              onClick={() => setIsOpen(false)}
              className={`text-base font-medium py-2 px-3 rounded-lg transition-colors ${
                currentPage === "contact"
                  ? "bg-white text-slate-950"
                  : "text-white/65 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              Contact
            </Link>
          </nav>

          {/* Auth Buttons */}
          <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
            <Link
              href="/sign-in"
              onClick={() => setIsOpen(false)}
              className="rounded-lg border border-white/10 px-4 py-2.5 text-center text-sm text-white/65 transition-colors hover:border-white/20 hover:text-white"
            >
              Sign In
            </Link>
            <Link
              href="/sign-up"
              onClick={() => setIsOpen(false)}
              className="btn-primary justify-center py-2.5 text-center text-sm"
            >
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
