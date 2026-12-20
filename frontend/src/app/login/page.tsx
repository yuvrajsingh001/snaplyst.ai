"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import Auth from "@/components/Auth";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { isAnonymousUser } from "@/lib/guestCredits";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Check if user is already authenticated
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (
        session &&
        (!isAnonymousUser(session.user) || location.pathname === "/")
      ) {
        router.push("/profile");
      }
    };
    checkSession();
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured())
      return setError(
        "Sign-in requires Supabase. You can use the local workspace below.",
      );
    setIsLoading(true);
    setError("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (
        isAnonymousUser(session?.user) &&
        !confirm(
          "Logging into another account will end access to your guest listings. Continue?",
        )
      ) {
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        throw new Error(signInError.message);
      }

      router.push("/profile");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to login. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Auth
      email={[email, setEmail]}
      password={[password, setPassword]}
      busy={isLoading}
      message={error}
      submit={handleSubmit}
    />
  );
}
