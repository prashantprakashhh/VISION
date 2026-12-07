import { auth } from "@/lib/google-auth";
import { prisma } from "@/lib/prisma";
import { NotificationList } from "@/components/dashboard/NotificationList";

export default async function NotificationsPage() {
  const { userId } = await auth();
  if (!userId) return null;

  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return <NotificationList notifications={notifications} emptyHint="New assignments and updates from your teachers will appear here." />;
}
