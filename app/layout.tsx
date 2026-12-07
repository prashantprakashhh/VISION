import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { PWARegister } from "@/components/PWARegister";
import { RevealObserver } from "@/components/motion/RevealObserver";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: "VISION — Your Personal Exam Tutor", template: "%s · VISION" },
  description:
    "Knowledge-graph driven exam preparation for CBSE, ICSE and ISC (Class 1–12) and competitive exams like JEE, NEET, GATE, CAT and UPSC. Syllabus-mapped mocks, prerequisite-aware remediation and cited AI tutoring.",
  keywords: ["CBSE mock test", "ICSE mock test", "ISC", "exam preparation", "knowledge graph", "JEE", "NEET", "GATE", "CAT", "UPSC", "practice questions"],
  applicationName: "VISION",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "VISION — Your Personal Exam Tutor", description: "Syllabus-mapped mocks, a learner knowledge graph and cited AI tutoring for school boards and competitive exams.", type: "website", images: ["/icon.svg"] },
  twitter: { card: "summary", title: "VISION — Your Personal Exam Tutor", description: "Adaptive exam preparation and personal coaching." },
};

export const viewport: Viewport = { themeColor: "#050505", colorScheme: "dark", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", GeistSans.variable, GeistMono.variable)} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="text-white antialiased" suppressHydrationWarning>
        <RevealObserver />
        {children}
        <PWARegister />
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
