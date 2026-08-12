// Auth.js sessions are independently signed browser sessions.
import { auth } from "@/lib/google-auth";
import { NextResponse } from "next/server";

export async function POST() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ success: true });
}
