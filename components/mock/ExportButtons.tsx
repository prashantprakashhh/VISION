"use client";

import { Download, FileText, FileKey } from "lucide-react";
import { jsPDF } from "jspdf";
import { useState } from "react";

type Question = {
  questionText: string;
  options: string;
  correctAnswer: number;
  questionType: string;
  difficulty: string;
  diagramSvg: string | null;
  expectedAnswer: string | null;
  explanation: string;
  hint: string | null;
  memoryTip: string | null;
  source: string | null;
  orderIndex: number;
};

type ExportButtonsProps = {
  mockTitle: string;
  examType: string;
  questions: Question[];
  durationMinutes: number;
};

export function ExportButtons({ mockTitle, examType, questions, durationMinutes }: ExportButtonsProps) {
  const [exporting, setExporting] = useState<"questions" | "answers" | null>(null);

  async function exportQuestionsOnly() {
    setExporting("questions");
    try {
      await exportPdf(false);
    } finally {
      setExporting(null);
    }
  }

  async function exportAnswerKey() {
    setExporting("answers");
    try {
      await exportPdf(true);
    } finally {
      setExporting(null);
    }
  }

  async function exportPdf(includeAnswers: boolean) {
    const sortedQuestions = [...questions].sort((a, b) => a.orderIndex - b.orderIndex);
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const marginX = 48;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const maxWidth = pageWidth - marginX * 2;
    let y = 56;

    const ensureSpace = (height: number) => {
      if (y + height <= pageHeight - 48) return;
      doc.addPage();
      y = 56;
    };

    const writeText = (text: string, options?: { size?: number; style?: "normal" | "bold"; gap?: number; color?: [number, number, number] }) => {
      const fontSize = options?.size ?? 10;
      const lineHeight = fontSize + 5;
      doc.setFont("helvetica", options?.style ?? "normal");
      doc.setFontSize(fontSize);
      doc.setTextColor(...(options?.color ?? [32, 38, 46]));
      const lines = doc.splitTextToSize(cleanPdfText(text), maxWidth) as string[];
      ensureSpace(lines.length * lineHeight + (options?.gap ?? 8));
      doc.text(lines, marginX, y);
      y += lines.length * lineHeight + (options?.gap ?? 8);
    };

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 120, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text(cleanPdfText(includeAnswers ? `${mockTitle} - Answer Key` : mockTitle), marginX, 48, { maxWidth });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(203, 213, 225);
    doc.text(`Exam: ${cleanPdfText(examType)}   Questions: ${sortedQuestions.length}   Duration: ${durationMinutes} min`, marginX, 76, { maxWidth });
    y = 148;

    for (let i = 0; i < sortedQuestions.length; i++) {
      const q = sortedQuestions[i];
      const options = parseOptions(q.options);
      const correctOption = String.fromCharCode(65 + q.correctAnswer);
      ensureSpace(110);

      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, y - 16, pageWidth - marginX, y - 16);
      writeText(`Question ${i + 1}`, { size: 12, style: "bold", gap: 4, color: [15, 23, 42] });
      writeText(`Type: ${q.questionType || "OBJECTIVE"} | Difficulty: ${q.difficulty || "MEDIUM"}`, { size: 8, gap: 8, color: [100, 116, 139] });
      writeText(q.questionText, { size: 10, gap: 10 });

      if (q.diagramSvg) {
        const diagram = await svgToPngDataUrl(q.diagramSvg);
        if (diagram) {
          const imageWidth = Math.min(maxWidth, diagram.width);
          const imageHeight = Math.min(260, (diagram.height / diagram.width) * imageWidth);
          ensureSpace(imageHeight + 22);
          doc.setDrawColor(226, 232, 240);
          doc.setFillColor(248, 250, 252);
          doc.roundedRect(marginX, y, imageWidth, imageHeight + 12, 8, 8, "FD");
          doc.addImage(diagram.dataUrl, "PNG", marginX + 6, y + 6, imageWidth - 12, imageHeight);
          y += imageHeight + 22;
        } else {
          writeText("[Diagram could not be embedded in this PDF]", { size: 9, style: "bold", gap: 10, color: [51, 65, 85] });
        }
      }

      options.forEach((opt, j) => {
        const label = String.fromCharCode(65 + j);
        const answerMarker = includeAnswers && j === q.correctAnswer ? "[CORRECT] " : "";
        writeText(`${answerMarker}${label}. ${opt}`, { size: 9, gap: 5, color: [51, 65, 85] });
      });

      // Hints temporarily disabled.
      // if (q.hint && !includeAnswers) {
      //   writeText(`Hint: ${q.hint}`, { size: 9, gap: 8, color: [71, 85, 105] });
      // }

      if (includeAnswers) {
        writeText(`Correct Answer: ${correctOption}`, { size: 10, style: "bold", gap: 6, color: [22, 101, 52] });
        writeText(`Explanation: ${q.explanation}`, { size: 9, gap: 6 });

        if (q.memoryTip) {
          writeText(`Memory Tip: ${q.memoryTip}`, { size: 9, gap: 6, color: [71, 85, 105] });
        }

        if (q.expectedAnswer) {
          writeText(`Expected Answer / Rubric: ${q.expectedAnswer}`, { size: 9, gap: 6, color: [71, 85, 105] });
        }

        if (q.source) {
          writeText(`Source: ${q.source}`, { size: 8, gap: 8, color: [100, 116, 139] });
        }
      }
    }

    const pageCount = doc.getNumberOfPages();
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      doc.setPage(pageNumber);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Page ${pageNumber} of ${pageCount}`, pageWidth - marginX, pageHeight - 24, { align: "right" });
    }

    doc.save(`${sanitizeFilename(mockTitle)}_${includeAnswers ? "AnswerKey" : "Questions"}.pdf`);
  }

  function parseOptions(value: string): string[] {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  function cleanPdfText(value: string): string {
    return value
      .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/\s+/g, " ")
      .trim();
  }

  async function svgToPngDataUrl(svgValue: string): Promise<{ dataUrl: string; width: number; height: number } | null> {
    const svg = normalizeSvg(svgValue);
    if (!svg) return null;

    const { width, height } = getSvgSize(svg);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    try {
      const image = await loadImage(url);
      const scale = Math.min(2, window.devicePixelRatio || 1.5);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const context = canvas.getContext("2d");
      if (!context) return null;

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      return {
        dataUrl: canvas.toDataURL("image/png"),
        width,
        height,
      };
    } catch (error) {
      console.error("[ExportButtons] Failed to render SVG diagram for PDF:", error);
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("SVG image failed to load"));
      image.src = src;
    });
  }

  function getSvgSize(svg: string): { width: number; height: number } {
    const widthMatch = svg.match(/\swidth=["']?(\d+(?:\.\d+)?)/i);
    const heightMatch = svg.match(/\sheight=["']?(\d+(?:\.\d+)?)/i);
    if (widthMatch && heightMatch) {
      return { width: Number(widthMatch[1]), height: Number(heightMatch[1]) };
    }

    const viewBoxMatch = svg.match(/viewBox=["']\s*([\d.-]+)\s+([\d.-]+)\s+([\d.]+)\s+([\d.]+)\s*["']/i);
    if (viewBoxMatch) {
      return { width: Number(viewBoxMatch[3]), height: Number(viewBoxMatch[4]) };
    }

    return { width: 640, height: 360 };
  }

  function normalizeSvg(value?: string | null): string | null {
    const svg = value?.trim();
    if (!svg || !svg.startsWith("<svg") || !svg.endsWith("</svg>")) return null;
    if (/script|foreignObject|on\w+=|javascript:/i.test(svg)) return null;
    return svg;
  }

  function sanitizeFilename(name: string): string {
    return name.replace(/[^a-z0-9_\-]/gi, "_").substring(0, 100);
  }

  return (
    <div className="flex gap-2">
      {/* Export Questions Button */}
      <div className="relative group">
        <button
          onClick={exportQuestionsOnly}
          disabled={exporting !== null}
          className="p-2.5 rounded-lg bg-white/[0.04] border border-white/10 hover:border-white/20 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {exporting === "questions" ? (
            <Download className="w-4 h-4 text-white/50" />
          ) : (
            <FileText className="w-4 h-4 text-white/50" />
          )}
        </button>
        {/* Tooltip */}
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-gray-900 border border-white/10 rounded-lg text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          Export Questions
          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-gray-900" />
        </div>
      </div>

      {/* Export Answer Key Button */}
      <div className="relative group">
        <button
          onClick={exportAnswerKey}
          disabled={exporting !== null}
          className="p-2.5 rounded-lg bg-white/[0.04] border border-white/10 hover:border-white/20 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {exporting === "answers" ? (
            <Download className="w-4 h-4 text-white/50" />
          ) : (
            <FileKey className="w-4 h-4 text-white/50" />
          )}
        </button>
        {/* Tooltip */}
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-gray-900 border border-white/10 rounded-lg text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          Export Answer Key
          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-gray-900" />
        </div>
      </div>
    </div>
  );
}
