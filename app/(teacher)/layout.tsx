import { TopNav } from "@/components/layout/TopNav";
import { FloatingGames } from "@/components/FloatingGames";
import { requirePageRole } from "@/lib/authz";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  await requirePageRole(["TEACHER", "ADMIN"]);
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <TopNav role="teacher" />
      <main className="page-shell">{children}</main>
      <FloatingGames />
    </div>
  );
}
