"use client";

import { useEffect, useState } from "react";

export function AutoRefresh() {
  const [shouldRefresh, setShouldRefresh] = useState(true);

  useEffect(() => {
    // After first load, check if content is visible
    const timer = setTimeout(() => {
      setShouldRefresh(false); // Stop auto-refresh after content loads
    }, 10000); // Stop after 10 seconds

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!shouldRefresh) return;

    const interval = setInterval(() => {
      console.log("Auto-refreshing dashboard...");
      window.location.reload();
    }, 5000);

    return () => clearInterval(interval);
  }, [shouldRefresh]);

  return null;
}

