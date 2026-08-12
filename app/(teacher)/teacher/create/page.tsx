import Link from "next/link";
import { Globe, FileText, ArrowRight } from "lucide-react";

export default function CreateMockPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Create Mock Exam</h1>
        <p className="text-white/40 text-sm mt-1">Choose your content source</p>
      </div>

      {/* Options */}
      <div className="grid sm:grid-cols-2 gap-4 max-w-3xl">
        {/* Web Search */}
        <Link href="/teacher/create/web" className="card-surface group p-7 flex flex-col gap-5 hover:border-white/20 transition-colors">
          <div className="w-11 h-11 rounded-xl bg-white/[0.06] flex items-center justify-center">
            <Globe className="w-5 h-5 text-white/60" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white mb-2">Web Search</h3>
            <p className="text-white/40 text-sm leading-relaxed">
              AI searches 10 years of official papers for any exam. Generates predictor questions in the exam&apos;s exact style.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["JEE Advanced", "NEET PG", "GATE", "CAT", "GRE"].map((e) => (
              <span key={e} className="badge">{e}</span>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-white/50 text-sm font-medium group-hover:text-white transition-colors mt-auto">
            Get Started <ArrowRight className="w-4 h-4" />
          </div>
        </Link>

        {/* Document Upload */}
        <Link href="/teacher/create/docs" className="card-surface group p-7 flex flex-col gap-5 hover:border-white/20 transition-colors">
          <div className="w-11 h-11 rounded-xl bg-white/[0.06] flex items-center justify-center">
            <FileText className="w-5 h-5 text-white/60" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white mb-2">Document Upload</h3>
            <p className="text-white/40 text-sm leading-relaxed">
              Upload your PDFs — notes, textbooks, study material. AI generates questions strictly from your documents.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {["PDF", "Lecture Notes", "Textbooks", "Custom"].map((e) => (
              <span key={e} className="badge">{e}</span>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-white/50 text-sm font-medium group-hover:text-white transition-colors mt-auto">
            Get Started <ArrowRight className="w-4 h-4" />
          </div>
        </Link>
      </div>
    </div>
  );
}
