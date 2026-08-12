import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { Bell, BookOpen, Sparkles } from "lucide-react";
import { MarkAllReadButton } from "@/components/dashboard/MarkAllReadButton";
import { cn } from "@/lib/utils";

export default async function NotificationsPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Notifications</h1>
          {unread > 0 && <p className="text-xs text-white/40 mt-0.5">{unread} unread</p>}
        </div>
        {unread > 0 && <MarkAllReadButton />}
      </div>

      {notifications.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-white/10 rounded-2xl">
          <Bell className="w-9 h-9 text-white/20 mx-auto mb-3" />
          <p className="text-white/40 text-sm">No notifications yet</p>
        </div>
      ) : (
        <div className="card-surface divide-y divide-white/[0.06]">
          {notifications.map((n) => (
            <div key={n.id} className={cn("flex items-start gap-3 px-5 py-4", !n.read && "bg-white/[0.02]")}>
              <div className="p-2 bg-white/[0.04] border border-white/10 rounded-lg shrink-0">
                {n.type === "assignment" ? <BookOpen className="w-4 h-4 text-white/50" /> : n.type === "ai_update" ? <Sparkles className="w-4 h-4 text-white/50" /> : <Bell className="w-4 h-4 text-white/40" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-white">{n.title}</p>
                  {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-white/60 shrink-0" />}
                </div>
                <p className="text-sm text-white/50 mt-0.5">{n.message}</p>
                <p className="text-xs text-white/25 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
