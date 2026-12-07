import { notFound } from "next/navigation";
import { auth } from "@/lib/google-auth";
import { CurriculumExplorer } from "@/components/graph/CurriculumExplorer";
import { defaultGraphExam } from "@/lib/graph-page";
import { buildGraphView } from "@/lib/graph-view";

export const metadata = { title: "Knowledge graph" };

export default async function GraphPage({ searchParams }: { searchParams: Promise<{ exam?: string }> }) {
  const { userId } = await auth();
  if (!userId) return null;
  const { exam } = await searchParams;
  const view = await buildGraphView(await defaultGraphExam(userId, "TEACHER", exam), { userId, role: "TEACHER" });
  if (!view) notFound();
  return <CurriculumExplorer initialView={view} role="teacher" />;
}
