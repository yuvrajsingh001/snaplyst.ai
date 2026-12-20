import Stripe from "stripe";
import { billingDatabase } from "./serverAuth";
export const configured = () =>
  Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_WEBHOOK_SECRET &&
      process.env.STRIPE_PRICE_ID &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.APP_URL,
  );
export const stripe = () =>
  new Stripe(process.env.STRIPE_SECRET_KEY!, { maxNetworkRetries: 1 });
export function isProPrice(p: Stripe.Price) {
  return (
    p.id === process.env.STRIPE_PRICE_ID &&
    p.currency === "aud" &&
    p.unit_amount === 2900 &&
    p.recurring?.interval === "month" &&
    p.recurring.interval_count === 1
  );
}
// Resolve the current state instead of trusting an old or replayed event.
export async function syncCustomer(customer: string, client:Stripe) {
  const db = billingDatabase();
  const { data: row, error } = await db
    .from("snaplyst_subscriptions")
    .select("user_id")
    .eq("customer_id", customer)
    .maybeSingle();
  if (error) throw error;
  if (!row) return false;
  const list = await client.subscriptions.list({
    customer,
    status: "all",
    price: process.env.STRIPE_PRICE_ID,
    limit: 100,
  });
  const active = list.data.find(
    (sub) =>
      sub.status === "active" &&
      sub.items.data.some((item) => isProPrice(item.price)),
  );
  const line = active?.items.data.find((i) => isProPrice(i.price));
  const { error: write } = await db
    .from("snaplyst_subscriptions")
    .update({
      subscription_id: active?.id ?? null,
      paid_until: line
        ? new Date(line.current_period_end * 1000).toISOString()
        : null,
      synced_at: new Date().toISOString(),
    })
    .eq("customer_id", customer);
  if (write) throw write;
  return Boolean(active);
}
