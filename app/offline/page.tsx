import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-5">
      <div className="card-surface w-full max-w-md animate-fade-up p-8 text-center">
        <span className="icon-box mx-auto h-12 w-12 p-0"><WifiOff className="h-5 w-5" /></span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-white">You’re offline</h1>
        <p className="mt-2 text-sm leading-6 text-neutral-400">
          Your study data is never cached on this device. Reconnect to open exams, coach history, study rooms and tutors.
        </p>
        <Link href="/" className="btn-primary mt-6 w-full sm:w-auto"><RefreshCw className="h-4 w-4" /> Try again</Link>
      </div>
    </main>
  );
}
