import Link from "next/link";
import { ArrowRight, FileText, Globe } from "lucide-react";

const SOURCES = [
  {
    href: "/teacher/create/web",
    icon: Globe,
    title: "Web research",
    description: "Generates questions in the style of past official papers, grounded in the current syllabus.",
    tags: ["CBSE", "ICSE", "ISC", "JEE", "NEET", "GATE"],
  },
  {
    href: "/teacher/create/docs",
    icon: FileText,
    title: "Your material",
    description: "Upload notes, textbook chapters or worksheets. Every question is cited back to your documents.",
    tags: ["PDF", "Lecture notes", "Textbooks", "Worksheets"],
  },
];

export default function CreateMockPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow eyebrow-red">Create</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Create a mock exam</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">Choose where the questions come from. You can review and edit every question before assigning.</p>
      </div>

      <div className="grid max-w-4xl gap-4 sm:grid-cols-2">
        {SOURCES.map(({ href, icon: Icon, title, description, tags }) => (
          <Link key={href} href={href} className="card-interactive group !flex flex-col gap-5 p-6">
            <span className="icon-box w-fit"><Icon className="h-5 w-5" /></span>
            <div>
              <h2 className="text-lg font-semibold text-white">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/50">{description}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => <span key={tag} className="badge">{tag}</span>)}
            </div>
            <span className="mt-auto flex items-center gap-1.5 text-sm font-semibold text-white/70 transition-colors group-hover:text-brand-ink">
              Get started <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
