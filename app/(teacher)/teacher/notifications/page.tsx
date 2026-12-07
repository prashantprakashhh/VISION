import { auth } from "@/lib/google-auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { NotificationList } from "@/components/dashboard/NotificationList";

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

  return <NotificationList notifications={notifications} emptyHint="Submissions and platform updates for your classes will appear here." />;
}
