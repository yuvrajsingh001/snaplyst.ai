import Link from "next/link";
import { useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { ContinueAsGuestButton } from "./guest/ContinueAsGuestButton";
type Field = [string, (value: string) => void];
export default function Auth({
  email,
  password,
  confirm,
  guest,
  busy,
  message,
  submit,
}: {
  email: Field;
  password: Field;
  confirm?: Field;
  guest?: boolean;
  busy: boolean;
  message: string;
  submit: React.FormEventHandler<HTMLFormElement>;
}) {
  const [visible, show] = useState<Record<string, boolean>>({});
  const fields: Record<string, Field> = { Email: email, Password: password };
  if (confirm) fields["Confirm password"] = confirm;
  return (
    <main className={"auth " + (confirm ? "signup" : "login")}>
      <div className="authInner">
        <Link href="/" className="brand">
          Snaplyst
        </Link>
        <h1>
          {guest
            ? "Save your guest session"
            : confirm
              ? "Create your account"
              : "Welcome back"}
        </h1>
        {guest && <p>Keep your photos and listings with this account.</p>}
        <form onSubmit={submit}>
          {Object.entries(fields).map(([label, [value, set]]) => {
            const secret = label !== "Email";
            return (
              <div key={label} className="relative">
                <label>
                  {label}
                  <input
                    required
                    autoComplete={
                      !secret
                        ? "email"
                        : confirm
                          ? "new-password"
                          : "current-password"
                    }
                    type={
                      !secret ? "email" : visible[label] ? "text" : "password"
                    }
                    value={value}
                    onChange={(e) => set(e.target.value)}
                  />
                </label>
                {secret && (
                  <button
                    type="button"
                    className="absolute right-0 bottom-0 p-3"
                    aria-label={(visible[label] ? "Hide " : "Show ") + label}
                    onClick={() =>
                      show({ ...visible, [label]: !visible[label] })
                    }
                  >
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                      fill="none"
                    >
                      <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                      {visible[label] && <path d="M3 3L21 21" />}
                    </svg>
                  </button>
                )}
              </div>
            );
          })}
          {message && <p role="status">{message}</p>}
          <button type="submit" className="primary w-full" disabled={busy}>
            {busy ? "Please wait…" : confirm ? "Sign up" : "Log in"}
          </button>
        </form>
        <p>
          {confirm ? "Already have an account? " : "New to Snaplyst? "}
          <Link href={confirm ? "/login" : "/signup"}>
            {confirm ? "Log in" : "Sign up"}
          </Link>
        </p>
        {guest ? (
          <Link href="/profile">Return to listings</Link>
        ) : (
          <div className="auth-alternatives">
            {isSupabaseConfigured() && (
              <div>
                <ContinueAsGuestButton />
                <p>
                  Upload listings as a guest. Create an account to keep access
                  after signing out.
                </p>
              </div>
            )}
            <div>
              <Link href="/demo">Try in this browser</Link>
              <p>Work in this tab. Listings clear on reload.</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
