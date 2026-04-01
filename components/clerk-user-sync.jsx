"use client";

import { useEffect } from "react";
import { useAuth, useUser } from "@clerk/nextjs";

export default function ClerkUserSync() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { user } = useUser();

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;

    const syncKey = `evalyze_user_synced_${userId}`;
    if (window.sessionStorage.getItem(syncKey) === "1") return;

    const controller = new AbortController();

    const syncUser = async () => {
      try {
        const response = await fetch("/api/users/me", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: user?.primaryEmailAddress?.emailAddress || null,
            name: user?.fullName || null,
            imageUrl: user?.imageUrl || null,
          }),
          signal: controller.signal,
        });

        if (response.ok) {
          window.sessionStorage.setItem(syncKey, "1");
        }
      } catch {
        // Keep silent; next navigation or refresh will retry.
      }
    };

    syncUser();

    return () => controller.abort();
  }, [isLoaded, isSignedIn, userId, user]);

  return null;
}
