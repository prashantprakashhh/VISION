import { TopNav } from "@/components/layout/TopNav";
import { FloatingGames } from "@/components/FloatingGames";
import { requirePageRole } from "@/lib/authz";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePageRole(["ADMIN"]);
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <TopNav role="admin" />
      <main className="page-shell">{children}</main>
      <FloatingGames />
    </div>
  );
}
