import { Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { RoleChanger } from "@/components/dashboard/RoleChanger";
import { EmptyState } from "@/components/dashboard/EmptyState";

export default async function AdminUsersPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { attempts: true, createdMocks: true } } },
  });

  return (
    <div className="space-y-6">
      <header>
        <p className="section-title !mb-1">Admin</p>
        <h1 className="text-2xl font-bold tracking-tight text-white">Users</h1>
        <p className="mt-1 text-sm text-white/50">{users.length} registered user{users.length !== 1 ? "s" : ""}</p>
      </header>

      {users.length === 0 ? (
        <EmptyState icon={Users} title="No users yet" description="Accounts appear here after their first sign-in." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th className="hidden md:table-cell">Role</th>
                <th className="hidden !text-right sm:table-cell">Attempts</th>
                <th className="hidden !text-right lg:table-cell">Mocks</th>
                <th className="hidden !text-right lg:table-cell">Joined</th>
                <th className="!text-right">Change</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="max-w-0 w-full">
                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong bg-surface-3 text-xs font-semibold text-white">
                        {u.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate font-medium text-white">{u.name}</span>
                        <span className="block truncate text-xs text-white/40">{u.email}</span>
                      </div>
                    </div>
                  </td>
                  <td className="hidden md:table-cell">
                    <span className={cn("badge capitalize", u.role === "ADMIN" && "badge-red")}>{u.role.toLowerCase()}</span>
                  </td>
                  <td className="hidden text-right tabular sm:table-cell">{u._count.attempts}</td>
                  <td className="hidden text-right tabular lg:table-cell">{u._count.createdMocks}</td>
                  <td className="hidden whitespace-nowrap text-right tabular lg:table-cell">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="text-right">
                    <div className="flex justify-end"><RoleChanger userId={u.id} currentRole={u.role} /></div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
