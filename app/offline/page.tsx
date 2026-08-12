import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";

export default function OfflinePage() {
  return <main className="flex min-h-screen items-center justify-center p-6"><div className="card-surface max-w-md p-8 text-center"><WifiOff className="mx-auto h-9 w-9 text-white/25" /><h1 className="mt-5 text-2xl font-black text-white">You’re offline</h1><p className="mt-2 text-sm leading-6 text-white/40">VISION keeps private study data network-only. Reconnect to access exams, coach history, rooms, and tutoring.</p><Link href="/" className="btn-primary mt-6"><RefreshCw className="h-4 w-4" /> Try again</Link></div></main>;
}
