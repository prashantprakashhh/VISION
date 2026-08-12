import { auth } from "@/lib/google-auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { MarkAllReadButton } from "@/components/dashboard/MarkAllReadButton";

export default async function TeacherNotificationsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "TEACHER") redirect("/onboarding");

  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-white/40 mt-1">
              {unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}
            </p>
          )}
        </div>
        {unreadCount > 0 && <MarkAllReadButton />}
      </div>

      {notifications.length === 0 ? (
        <div className="card-surface py-12 text-center">
          <p className="text-white/40">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`p-4 rounded-xl border transition-colors ${
                notif.read
                  ? "border-white/10 bg-white/[0.03]"
                  : "border-[#f43f5e]/35 bg-[#f43f5e]/10"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <h3 className="font-semibold text-white text-sm mb-1">
                    {notif.title}
                  </h3>
                  <p className="text-sm text-white/60">{notif.message}</p>
                  <p className="text-xs text-white/30 mt-2">
                    {new Date(notif.createdAt).toLocaleString()}
                  </p>
                </div>
                {!notif.read && (
                  <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#f43f5e]" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
