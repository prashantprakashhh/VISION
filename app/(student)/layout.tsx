import { TopNav } from "@/components/layout/TopNav";
import { FloatingGames } from "@/components/FloatingGames";
import { requirePageRole } from "@/lib/authz";
import { FocusMode } from "@/components/focus/FocusMode";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requirePageRole(["STUDENT"]);
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <TopNav role="student" />
      <main className="page-shell">{children}</main>
      <FloatingGames />
      <FocusMode />
    </div>
  );
}
