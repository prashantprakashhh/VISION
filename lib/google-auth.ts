import { getServerSession } from "next-auth";
import { getToken as getNextAuthToken } from "next-auth/jwt";
import { SignJWT } from "jose";
import { headers } from "next/headers";
import { authOptions } from "@/lib/auth-options";

const BACKEND_TOKEN_TTL = "5m";

async function createBackendToken(userId: string, email?: string | null, name?: string | null) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) return null;

  return new SignJWT({ provider: "google", email, name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer("vision-web")
    .setAudience("vision-api")
    .setIssuedAt()
    .setExpirationTime(BACKEND_TOKEN_TTL)
    .sign(new TextEncoder().encode(secret));
}

export async function auth() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id ?? null;
  const requestHeaders = await headers();
  const token = await getNextAuthToken({
    req: { headers: Object.fromEntries(requestHeaders.entries()) } as never,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
    cookieName: process.env.NODE_ENV === "production" ? "__Secure-vision.session-token" : "vision.session-token",
  }).catch(() => null);

  return {
    userId,
    sessionId: token?.jti ?? null,
    session,
    getToken: async () => userId ? createBackendToken(userId, session?.user?.email, session?.user?.name) : null,
  };
}
