"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { continueAsGuest } from "@/lib/guestSession";

export function ContinueAsGuestButton() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleClick = async () => {
    setIsLoading(true);
    setError("");
    try {
      await continueAsGuest();
      router.push("/profile");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start a guest session",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="guestAction">
      <button type="button" onClick={handleClick} disabled={isLoading}>
        {isLoading ? "Starting guest session…" : "Continue as guest"}
      </button>
      {error && (
        <div className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
          <p>{error}</p>
          <a href="/signup" className="mt-1 inline-block font-medium underline">
            Create a free account
          </a>
        </div>
      )}
    </div>
  );
}
