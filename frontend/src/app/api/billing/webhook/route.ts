import { configured, stripe, syncCustomer } from "@/lib/billing";
export async function POST(req: Request) {
  if (!configured())
    return new Response("Billing unavailable", { status: 503 });
  const client=stripe();let event;
  try {
    event = client.webhooks.constructEvent(
      await req.text(),
      req.headers.get("stripe-signature") || "",
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  const object = event.data.object;
  if (
    "customer" in object &&
    typeof object.customer === "string" &&
    /^(customer\.subscription\.|checkout\.session\.completed|invoice\.(paid|payment_failed))/.test(
      event.type,
    )
  ) {
    try {
      await syncCustomer(object.customer,client);
    } catch {
      return new Response("Retry", { status: 500 });
    }
  }
  return Response.json({ received: true });
}
