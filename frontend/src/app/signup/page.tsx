"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import Auth from "@/components/Auth";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { isAnonymousUser } from "@/lib/guestCredits";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isGuestUpgrade, setIsGuestUpgrade] = useState(false);

  useEffect(() => {
    // Check if user is already authenticated
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session && !isAnonymousUser(session.user)) {
        router.push("/profile");
      } else {
        setIsGuestUpgrade(isAnonymousUser(session?.user));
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

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setIsLoading(false);
      return;
    }

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (isAnonymousUser(session?.user)) {
        const { data: upgrade, error: upgradeError } =
          await supabase.auth.updateUser({
            email,
            password,
          });
        if (upgradeError) {
          throw new Error(upgradeError.message);
        }
        if (
          upgrade.user &&
          !isAnonymousUser(upgrade.user) &&
          upgrade.user.email === email.trim().toLowerCase()
        ) {
          router.replace("/profile");
          return;
        }
        setError(
          "Check your email to confirm your account. Your guest photos stay with you.",
        );
        setIsLoading(false);
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signUpError) {
        throw new Error(signUpError.message);
      }

      if (data.session) {
        router.replace("/profile");
        return;
      }
      setError("Check your email to confirm your account!");
      setIsLoading(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to sign up. Please try again.",
      );
      setIsLoading(false);
    }
  };

  return (
    <Auth
      email={[email, setEmail]}
      password={[password, setPassword]}
      confirm={[confirmPassword, setConfirmPassword]}
      guest={isGuestUpgrade}
      busy={isLoading}
      message={error}
      submit={handleSubmit}
    />
  );
}
