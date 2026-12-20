import { signedIn, billingDatabase } from "@/lib/serverAuth";
import { configured, stripe, isProPrice, syncCustomer } from "@/lib/billing";
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({
    billing: configured(),
    ai: Boolean(process.env.GEMINI_API_KEY),
  });
}
export async function POST(req: Request) {
  const fail = (error: string, status = 400) =>
    Response.json({ error }, { status });
  if (!configured()) return fail("Checkout has not been connected yet.", 503);
  try {
    const auth = await signedIn(req);
    if (!auth) return fail("Sign in to subscribe.", 401);
    const { user } = auth,
      db = billingDatabase(),
      client = stripe();
    const url = new URL("/profile?view=Pro", process.env.APP_URL!).href;
    const { data, error } = await db
      .from("snaplyst_subscriptions")
      .select("customer_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    let customer = data?.customer_id;
    const { action } = await req.json();
    if (action === "refresh")
      return Response.json({
        active: customer ? await syncCustomer(customer,client) : false,
      });
    if (action === "portal" && customer) {
      const portal = await client.billingPortal.sessions.create({
        customer,
        return_url: url,
      });
      return Response.json({ url: portal.url });
    }
    if (action !== "checkout") return fail("Unknown billing request");
    const price = await client.prices.retrieve(process.env.STRIPE_PRICE_ID!);
    if (!price.active || !isProPrice(price))
      return fail("Checkout price does not match A$29 per month.", 503);
    if (!customer) {
      const created = await client.customers.create(
        { email: user.email, metadata: { snaplyst_user: user.id } },
        { idempotencyKey: "snaplyst-" + user.id },
      );
      customer = created.id;
      const { error: write } = await db
        .from("snaplyst_subscriptions")
        .insert({ user_id: user.id, customer_id: customer });
      if (write) throw write;
    }
    const subscriptions = await client.subscriptions.list({
      customer,
      price: price.id,
      status: "all",
    });
    if (
      subscriptions.data.some(
        (s) => !["canceled", "incomplete_expired"].includes(s.status),
      )
    ) {
      await syncCustomer(customer,client);
      const portal = await client.billingPortal.sessions.create({
        customer,
        return_url: url,
      });
      return Response.json({ url: portal.url });
    }
    const session = await client.checkout.sessions.create(
      {
        customer,
        mode: "subscription",
        line_items: [{ price: price.id, quantity: 1 }],
        success_url: url + "&checkout=complete",
        cancel_url: url,
        client_reference_id: user.id,
      },
      {
        idempotencyKey:
          "checkout-" + customer + "-" + Math.floor(Date.now() / 1800000),
      },
    );
    return Response.json({ url: session.url });
  } catch {
    return fail("Could not open Stripe. Please try again.", 502);
  }
}
