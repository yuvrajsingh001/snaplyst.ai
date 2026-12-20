import { expect, it } from "vitest";
import Papa from "papaparse";
import type { ProductForExport } from "./types/export";
import { generate, forMarket, facebookText } from "./markets";
const item: ProductForExport = {
  id: "1",
  title: "Jacket",
  price: 50,
  condition: "Good",
  description: "Lightweight",
  images: ["a", "b"].map((id) => ({
    id,
    publicUrl: "https://example.org/" + id,
    storage_path: id,
  })),
  channels: {
    depopEnabled: true,
    shopifyEnabled: true,
    ebayEnabled: true,
    facebookEnabled: true,
    overrides: {
      ebay: { title: "Vintage jacket", categoryId: "12345", price: 75 },
      facebook: { price: 40, delivery: "Pickup", location: "Sydney" },
      shopify: { price: 64, description: "New description" },
    },
  },
};
it("keeps platform edits independent and preserves shared details", () => {
  expect(forMarket(item, "shopify").channels.shopify?.variantPrice).toBe(64);
  expect(forMarket(item, "depop").description).toBe("Lightweight");
  expect(forMarket(item, "depop").price).toBe(50);
  expect(item.title).toBe("Jacket");
});
it("exports eBay drafts with separate titles, prices and both photos", async () => {
  const csv = await generate("ebay", [item]);
  expect(Papa.parse(csv, { header: true }).data[0]).toMatchObject({
    Action: "Draft",
    "Category ID": "12345",
    Title: "Vintage jacket",
    Price: "75",
    "Item photo URL": "https://example.org/a|https://example.org/b",
    "Condition ID": "USED",
  });
  await expect(
    generate("ebay", [
      { ...item, channels: { ...item.channels, overrides: {} } },
    ]),
  ).rejects.toThrow(/category ID/);
});
it("shares the Facebook settings between CSV and copy", async () => {
  expect(facebookText(item)).toContain("$40");
  expect(facebookText(item)).toContain("Sydney");
  expect(
    Papa.parse(await generate("facebook", [item]), { header: true }).data[0],
  ).toMatchObject({ Price: "40", Location: "Sydney", Delivery: "Pickup" });
});
