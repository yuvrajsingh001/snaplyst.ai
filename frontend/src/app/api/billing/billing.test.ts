import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { POST } from "./route";
import { POST as webhook } from "./webhook/route";
import { stripe } from "@/lib/billing";
const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  price: vi.fn(),
  list: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@/lib/serverAuth", () => ({
  signedIn: async () => ({ user: { id: "seller" } }),
  billingDatabase: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { user_id: "seller", customer_id: "cus_1" },
          }),
        }),
      }),
      update: (fields: unknown) => ({
        eq: async () => {
          mocks.update(fields);
          return {};
        },
      }),
    }),
  }),
}));
vi.mock("@/lib/billing", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing")>();
  return {
    ...actual,
    stripe: () => ({
      webhooks: actual.stripe().webhooks,
      prices: { retrieve: mocks.price },
      subscriptions: { list: mocks.list },
      checkout: { sessions: { create: mocks.create } },
    }),
  };
});
const price = {
  active: true,
  id: "price_1",
  currency: "aud",
  unit_amount: 2900,
  recurring: { interval: "month", interval_count: 1 },
};
beforeEach(() => {
  for (const name of [
    "STRIPE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "STRIPE_WEBHOOK_SECRET",
  ])
    vi.stubEnv(name, "test");
  vi.stubEnv("APP_URL", "https://example.com");
  vi.stubEnv("STRIPE_PRICE_ID", "price_1");
  mocks.price.mockResolvedValue(price);
  mocks.list.mockResolvedValue({ data: [] });
  mocks.create.mockResolvedValue({ url: "https://checkout.stripe.com/test" });
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});
const checkout = () =>
  POST(
    new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify({ action: "checkout" }),
    }),
  );
it("checks the configured price before opening checkout", async () => {
  expect((await checkout()).status).toBe(200);
  expect(mocks.create).toHaveBeenCalledWith(
    expect.objectContaining({
      customer: "cus_1",
      line_items: [{ price: "price_1", quantity: 1 }],
    }),
    expect.anything(),
  );
  mocks.price.mockResolvedValueOnce({ ...price, currency: "usd" });
  expect((await checkout()).status).toBe(503);
  expect(mocks.create).toHaveBeenCalledTimes(1);
});
it("verifies signatures and synchronizes paid access and cancellation", async () => {
  const payload = JSON.stringify({
    type: "customer.subscription.updated",
    data: { object: { customer: "cus_1" } },
  });
  const signature = stripe().webhooks.generateTestHeaderString({
    payload,
    secret: "test",
  });
  const send = (sig: string) =>
    webhook(
      new Request("https://example.com", {
        method: "POST",
        body: payload,
        headers: { "stripe-signature": sig },
      }),
    );
  expect((await send("invalid")).status).toBe(400);
  expect(mocks.update).not.toHaveBeenCalled();
  mocks.list.mockResolvedValueOnce({
    data: [
      {
        id: "sub",
        status: "active",
        items: { data: [{ price, current_period_end: 2000000000 }] },
      },
    ],
  });
  expect((await send(signature)).status).toBe(200);
  expect(mocks.update).toHaveBeenCalledWith(
    expect.objectContaining({
      subscription_id: "sub",
      paid_until: new Date(2000000000000).toISOString(),
    }),
  );
  await send(signature);
  expect(mocks.update).toHaveBeenLastCalledWith(
    expect.objectContaining({ paid_until: null }),
  );
});
