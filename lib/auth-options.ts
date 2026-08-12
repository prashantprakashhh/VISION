import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (!googleClientId || !googleClientSecret) {
  console.warn("Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
}

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: googleClientId ?? "missing-google-client-id",
      clientSecret: googleClientSecret ?? "missing-google-client-secret",
      authorization: {
        params: {
          prompt: "select_account",
          access_type: "offline",
          response_type: "code",
        },
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/sign-in", error: "/sign-in" },
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.provider === "google" && profile) {
        const googleProfile = profile as typeof profile & { picture?: string };
        const email = String(profile.email ?? "").toLowerCase();
        const user = await prisma.user.findFirst({
          where: { OR: [{ googleSub: String(profile.sub) }, { email }] },
          select: { id: true },
        });
        token.userId = user?.id ?? String(profile.sub);
        token.picture = googleProfile.picture ?? token.picture;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.userId ?? token.sub ?? "");
        const dbUser = session.user.id
          ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } })
          : null;
        session.user.role = dbUser?.role ?? null;
      }
      return session;
    },
    async signIn({ account, profile }) {
      if (account?.provider !== "google" || !profile?.sub || !profile.email) return false;
      const googleProfile = profile as typeof profile & { email_verified?: boolean };
      if (googleProfile.email_verified === false) return false;

      const providerId = String(profile.sub);
      const email = profile.email.toLowerCase();
      const existing = await prisma.user.findFirst({ where: { OR: [{ googleSub: providerId }, { email }] } });
      if (existing) {
        await prisma.user.update({
          where: { id: existing.id },
          data: { googleSub: providerId, email, name: profile.name ?? email },
        });
      } else {
        await prisma.user.create({
          data: { id: providerId, googleSub: providerId, email, name: profile.name ?? email, role: "STUDENT" },
        });
      }
      return true;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (new URL(url).origin === baseUrl) return url;
      return `${baseUrl}/onboarding`;
    },
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === "production" ? "__Secure-vision.session-token" : "vision.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
};
