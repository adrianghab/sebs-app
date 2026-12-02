"use client";

import { useEffect } from "react";

/** Registers /sw.js in production so the app can be installed and has an offline page. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Not fatal: the app works the same without it.
    });
  }, []);
  return null;
}
