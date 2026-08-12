import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { RoleChanger } from "@/components/dashboard/RoleChanger";

export default async function AdminUsersPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { attempts: true, createdMocks: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Users</h1>
        <p className="text-white/40 text-sm mt-1">{users.length} registered users</p>
      </div>

      <div className="card-surface divide-y divide-white/[0.06]">
        {users.map((u) => (
          <div key={u.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="font-medium text-white text-sm">{u.name}</p>
              <p className="text-xs text-white/40">{u.email}</p>
              <p className="text-xs text-white/25 mt-0.5">
                {u._count.attempts} attempts · {u._count.createdMocks} mocks created · Joined {new Date(u.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="bg-white/[0.04] text-white/40 border-white/10 text-xs">{u.role}</Badge>
              <RoleChanger userId={u.id} currentRole={u.role} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
