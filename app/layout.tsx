import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { PWARegister } from "@/components/PWARegister";
import { AmbientPointer } from "@/components/effects/AmbientPointer";

const geist = GeistSans;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: "VISION — Your Personal Exam Tutor", template: "%s · VISION" },
  description:
    "Practice with exam-style questions for JEE, NEET, GATE, CAT, GRE, GMAT, SAT, UPSC, USMLE & more. Questions curated from 10 years of official papers.",
  keywords: ["exam preparation", "JEE", "NEET", "GATE", "CAT", "GRE", "GMAT", "SAT", "UPSC", "USMLE", "mock tests", "practice questions"],
  applicationName: "VISION",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "VISION — Your Personal Exam Tutor", description: "Adaptive exam preparation, focused study, cited AI tutoring, and progress coaching.", type: "website", images: ["/icon.svg"] },
  twitter: { card: "summary", title: "VISION — Your Personal Exam Tutor", description: "Adaptive exam preparation and personal coaching." },
};

export const viewport: Viewport = { themeColor: "#080405", colorScheme: "dark", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className={cn(geist.variable, "text-white antialiased")} suppressHydrationWarning>
        <AmbientPointer />
        {children}
        <PWARegister />
        <Toaster richColors position="top-right" theme="dark" />
      </body>
    </html>
  );
}
