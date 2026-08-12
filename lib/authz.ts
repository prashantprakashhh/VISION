import { auth } from "@/lib/google-auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { Role } from "@prisma/client";

const HOME: Record<Role, string> = {
  STUDENT: "/student/dashboard",
  TEACHER: "/teacher/dashboard",
  ADMIN: "/admin/dashboard",
};

export async function requirePageRole(allowed: Role[]) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
  if (!user) redirect("/onboarding");
  if (!allowed.includes(user.role)) redirect(HOME[user.role]);
  return user;
}

export async function getApiUser(allowed?: Role[]) {
  const { userId } = await auth();
  if (!userId) return { error: "Unauthorized", status: 401 as const, user: null };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, email: true, name: true } });
  if (!user) return { error: "User not found", status: 404 as const, user: null };
  if (allowed && !allowed.includes(user.role)) return { error: "Forbidden", status: 403 as const, user: null };
  return { error: null, status: 200 as const, user };
}
