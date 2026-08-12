import { ShieldCheck } from "lucide-react";
import { VisionWordmark } from "@/components/brand/VisionMark";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const { callbackUrl, error } = await searchParams;
  const oauthConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden p-4"
      style={{
        background:
          "radial-gradient(ellipse 80% 60% at 20% 20%, rgba(244,63,94,0.19) 0%, transparent 60%), radial-gradient(ellipse 60% 50% at 80% 80%, rgba(255,184,107,0.08) 0%, transparent 60%), #080405",
      }}
    >
      <div className="absolute inset-0 opacity-[0.03] [background-image:linear-gradient(rgba(255,255,255,0.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.8)_1px,transparent_1px)] [background-size:48px_48px]" />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <VisionWordmark className="justify-center" markClassName="h-12 w-16" />
          <p className="mt-2 text-sm text-white/45">Welcome back to your exam workspace</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111827]/95 p-7 shadow-2xl backdrop-blur-xl">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-white">Sign in securely</h1>
            <p className="mt-2 text-sm leading-6 text-white/45">
              Use your Google account. VISION never receives or stores your Google password.
            </p>
          </div>

          {error && (
            <p className="mb-4 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">
              Google sign-in could not be completed. Check the OAuth configuration and try again.
            </p>
          )}

          {!oauthConfigured && (
            <p className="mb-4 rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm leading-5 text-amber-100">
              Add Google OAuth client credentials to the local environment, then restart the frontend.
            </p>
          )}

          <GoogleSignInButton configured={oauthConfigured} callbackUrl={callbackUrl?.startsWith("/") ? callbackUrl : "/onboarding"} />

          <div className="mt-6 flex items-start gap-2.5 border-t border-white/10 pt-5 text-xs leading-5 text-white/35">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300/60" />
            OAuth 2.0 with an encrypted, HTTP-only app session. Access can be revoked from your Google account at any time.
          </div>
        </div>
      </div>
    </div>
  );
}
