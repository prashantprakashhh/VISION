import { auth } from "@/lib/google-auth";
import { prisma } from "./prisma";

export type UserRole = "STUDENT" | "TEACHER" | "ADMIN";

export async function getCurrentUserWithRole() {
  const { userId } = await auth();
  if (!userId) return null;

  const dbUser = await prisma.user.findUnique({ where: { id: userId } });
  return dbUser;
}

export async function requireRole(role: UserRole) {
  const user = await getCurrentUserWithRole();
  if (!user || user.role !== role) {
    throw new Error("Unauthorized");
  }
  return user;
}

export async function syncUserToDB() {
  const { session, userId } = await auth();
  if (!userId || !session?.user?.email) return null;

  return prisma.user.upsert({
    where: { id: userId },
    create: { id: userId, email: session.user.email, name: session.user.name ?? session.user.email, role: "STUDENT" },
    update: { email: session.user.email, name: session.user.name ?? session.user.email },
  });
}
