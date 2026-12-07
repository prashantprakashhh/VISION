import { Bell, BookOpen, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { MarkAllReadButton } from "@/components/dashboard/MarkAllReadButton";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
}

export function NotificationList({ notifications, emptyHint }: { notifications: NotificationItem[]; emptyHint: string }) {
  const unread = notifications.filter((notification) => !notification.read).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="section-title !mb-1">Inbox</p>
          <h1 className="text-2xl font-bold tracking-tight text-white">Notifications</h1>
          <p className="mt-1 text-sm text-white/50">{unread ? `${unread} unread` : "You're all caught up"}</p>
        </div>
        {unread > 0 ? <MarkAllReadButton /> : null}
      </div>

      {notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" description={emptyHint} />
      ) : (
        <ul className="card-surface divide-y divide-line overflow-hidden">
          {notifications.map((notification) => {
            const Icon = notification.type === "assignment" ? BookOpen : notification.type === "ai_update" ? Sparkles : Bell;
            return (
              <li key={notification.id} className={cn("flex items-start gap-3 px-4 py-4 sm:px-5", !notification.read && "card-accent bg-surface-2")}>
                <span className="icon-box shrink-0"><Icon className={cn("h-4 w-4", notification.read && "text-white/40")} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className={cn("text-sm font-semibold", notification.read ? "text-white/70" : "text-white")}>{notification.title}</p>
                    {!notification.read ? <span className="badge badge-red shrink-0">New</span> : null}
                  </div>
                  <p className="mt-1 text-sm leading-6 text-white/50">{notification.message}</p>
                  <p className="mt-1.5 text-xs text-white/35 tabular">{new Date(notification.createdAt).toLocaleString()}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
