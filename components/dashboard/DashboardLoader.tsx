"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function DashboardLoader({ children, expectedRole: _expectedRole }: { children: React.ReactNode; expectedRole: string }) {
  const router = useRouter();
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (retryCount === 0) {
      const timer = setTimeout(() => {
        setRetryCount(1);
        router.refresh();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [retryCount, router]);

  if (retryCount === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin mb-4" />
          <p className="text-white/60 text-sm">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
