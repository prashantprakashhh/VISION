"use client";

import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

type Question = {
  questionText: string;
  options: string;
  correctAnswer: number;
  explanation: string;
  // hint: string | null;
  memoryTip: string | null;
  source: string | null;
  orderIndex: number;
};

export function ExportCSVButton({ mockTitle, questions }: { mockTitle: string; questions: Question[] }) {
  function exportToCSV() {
    // CSV Header
    const headers = ["Question #", "Question", "Option A", "Option B", "Option C", "Option D", "Correct Answer", "Explanation", "Memory Tip", "Source"];

    // CSV Rows
    const rows = questions.map((q, i) => {
      const options: string[] = JSON.parse(q.options);
      const correctLetter = String.fromCharCode(65 + q.correctAnswer); // 0=A, 1=B, etc.

      return [
        i + 1,
        escapeCSV(q.questionText),
        escapeCSV(options[0] || ""),
        escapeCSV(options[1] || ""),
        escapeCSV(options[2] || ""),
        escapeCSV(options[3] || ""),
        correctLetter,
        escapeCSV(q.explanation),
        // escapeCSV(q.hint || ""),
        escapeCSV(q.memoryTip || ""),
        escapeCSV(q.source || ""),
      ];
    });

    // Combine
    const csv = [headers, ...rows]
      .map(row => row.join(","))
      .join("\n");

    // Download
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${sanitizeFilename(mockTitle)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function escapeCSV(str: string): string {
    if (!str) return '""';
    // Escape quotes and wrap in quotes
    return `"${str.replace(/"/g, '""')}"`;
  }

  function sanitizeFilename(name: string): string {
    return name.replace(/[^a-z0-9_\-]/gi, "_");
  }

  return (
    <Button variant="outline" onClick={exportToCSV} className="gap-1.5">
      <Download className="w-4 h-4" />
      Export CSV
    </Button>
  );
}
