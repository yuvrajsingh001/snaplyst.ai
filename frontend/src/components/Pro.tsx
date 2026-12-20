import Link from "next/link";
import { useEffect, useState } from "react";
import { authorized, type Plan } from "@/lib/plan";
import { Icon } from "./Workspace";
export default function Pro({
  account,
  registered = false,
  reload,
  ai,
  onAI,
}: {
  account?: Plan;
  registered?: boolean;
  reload?: () => void;
  ai?: boolean;
  onAI?: (v: boolean) => void;
}) {
  const [ready, set] = useState<{ billing: boolean; ai: boolean }>(),
    [status, tell] = useState(""),
    [loading, lock] = useState(false);
  useEffect(() => {
    fetch("/api/billing")
      .then((r) => r.json())
      .then(set)
      .catch(() => tell("Could not check availability."));
  }, []);
  useEffect(() => {
    if (
      registered &&
      new URLSearchParams(location.search).get("checkout") === "complete"
    ) {
      window.history.replaceState(null, "", "/profile?view=Pro");
      authorized("/api/billing", JSON.stringify({ action: "refresh" }))
        .then((r) => r.json())
        .then((data) => {
          tell(
            data.active
              ? "Pro is active."
              : "Waiting for Stripe confirmation. Refresh shortly.",
          );
          reload?.();
        })
        .catch(() => tell("Refresh to check payment status."));
    }
  }, [registered, reload]);
  async function checkout() {
    lock(true);
    try {
      const res = await authorized(
        "/api/billing",
        JSON.stringify({ action: account?.pro ? "portal" : "checkout" }),
      );
      const result = await res.json();
      if (!res.ok || !result.url)
        throw Error(result.error || "Checkout unavailable.");
      location.assign(result.url);
    } catch (e) {
      tell(e instanceof Error ? e.message : "Checkout unavailable.");
      lock(false);
    }
  }
  return (
    <section className="plans">
      <div className="bar">
        <h1>Snaplyst Pro</h1>
      </div>
      {account && (
        <div className="usage">
          <strong>
            {account.used}{" "}
            {account.pro ? "products created" : "of 100 free products used"}{" "}
            this month
          </strong>
          {!account.pro && <progress max={100} value={account.used} />}
          <p>
            Resets on the first day of each month at 00:00 UTC. Editing a
            listing uses no extra slots.
          </p>
        </div>
      )}
      <div className="tiers">
        <article>
          <h2>Free</h2>
          <h3>A$0</h3>
          <ul>
            <li>100 products per month</li>
            <li>Photo editing and background removal</li>
            <li>Four marketplace exports</li>
            <li>Sales tracking</li>
          </ul>
          {!account?.pro && (
            <strong>{registered ? "Current plan" : "Free workspace"}</strong>
          )}
        </article>
        <article>
          <h2>
            <Icon name="Pro" /> Pro
          </h2>
          <h3>
            A$29 <small>/ month</small>
          </h3>
          <ul>
            <li>Unlimited products</li>
            <li>Photo-based titles and descriptions</li>
            <li>Google Search for comparable listings</li>
            <li>Suggested AUD prices with sources</li>
          </ul>
          {!registered ? (
            <Link href="/signup" className="primary">
              Create an account
            </Link>
          ) : (
            <button
              className="primary"
              disabled={
                !ready?.billing || loading || (!account?.pro && !ready.ai)
              }
              onClick={checkout}
            >
              {loading
                ? "Opening Stripe…"
                : account?.pro
                  ? "Manage subscription"
                  : "Subscribe for A$29/month"}
            </button>
          )}
          {ready && (!ready.billing || !ready.ai) && (
            <p>
              {!ready.billing
                ? "Checkout isn’t connected yet."
                : "AI setup is pending."}
            </p>
          )}
          <small>Renews monthly. Manage or cancel through Stripe.</small>
        </article>
      </div>
      {account?.pro && (
        <label>
          <input
            type="checkbox"
            checked={ai}
            onChange={(e) => onAI?.(e.target.checked)}
          />{" "}
          Suggest listing details automatically with Google
        </label>
      )}
      <p role="status">{status}</p>
    </section>
  );
}
