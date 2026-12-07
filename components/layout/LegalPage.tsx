import { MarketingNav } from "@/components/layout/MarketingNav";
import { MarketingFooter } from "@/components/layout/MarketingFooter";

interface LegalPageProps {
  eyebrow: string;
  title: string;
  intro: string;
  sections: ReadonlyArray<readonly [string, string]>;
}

export function LegalPage({ eyebrow, title, intro, sections }: LegalPageProps) {
  return (
    <div className="min-h-screen">
      <MarketingNav />
      <main className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <nav className="sticky top-24 space-y-1 border-l border-line" aria-label="On this page">
            {sections.map(([heading], i) => (
              <a key={heading} href={`#s-${i}`} className="-ml-px block border-l border-transparent py-1.5 pl-4 text-[13px] text-neutral-500 transition-colors hover:border-brand hover:text-white">
                {heading}
              </a>
            ))}
          </nav>
        </aside>
        <div className="max-w-3xl">
          <p className="section-title">{eyebrow}</p>
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">{title}</h1>
          <p className="mt-5 text-[15px] leading-7 text-neutral-400">{intro}</p>
          <div className="mt-12 divide-y divide-line border-y border-line">
            {sections.map(([heading, body], i) => (
              <section key={heading} id={`s-${i}`} className="scroll-mt-24 py-7" data-reveal>
                <h2 className="flex items-baseline gap-3 text-base font-semibold text-white">
                  <span className="font-mono text-xs text-brand-ink">{String(i + 1).padStart(2, "0")}</span>
                  {heading}
                </h2>
                <p className="mt-2.5 pl-8 text-sm leading-7 text-neutral-400">{body}</p>
              </section>
            ))}
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
