import Link from "next/link";
import { VisionWordmark } from "@/components/brand/VisionMark";

const COLUMNS = [
  { title: "Product", links: [["Knowledge graph", "/#graph"], ["Mock generation", "/#product"], ["Pricing", "/pricing"]] },
  { title: "Company", links: [["About", "/about"], ["Contact", "/contact"], ["AI transparency", "/ai-transparency"]] },
  { title: "Legal", links: [["Privacy", "/privacy"], ["Terms", "/terms"]] },
] as const;

export function MarketingFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <VisionWordmark />
          <p className="mt-4 max-w-xs text-sm leading-6 text-neutral-500">
            Knowledge-graph exam preparation for CBSE, ICSE and ISC classrooms and competitive exams.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="eyebrow">{col.title}</p>
            <ul className="mt-4 space-y-2.5">
              {col.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="link-underline text-sm text-neutral-400 transition-colors hover:text-white">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-xs text-neutral-600 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>© {new Date().getFullYear()} VISION</span>
          <span className="font-mono">SKOS · PROV-O · SHACL-validated curriculum graph</span>
        </div>
      </div>
    </footer>
  );
}
