import Papa from "papaparse";
import type { ChannelConfig, Market, ProductCore } from "./types/product";
import type { ProductForExport } from "./types/export";
import { exportDepopCsv, exportShopifyCsv } from "./export";
export const names = {
  depop: "Depop",
  shopify: "Shopify",
  ebay: "eBay",
  facebook: "Facebook Marketplace",
};
export const markets = Object.keys(names) as Market[];
export const initialChannels: ChannelConfig = {
  depopEnabled: true,
  shopifyEnabled: true,
};
export function preferences(owner: string) {
  const defaults = {
    channels: initialChannels,
    days: 30,
    background: "original",
    together: false,
    location: "",
  };
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("snaplyst.prefs." + owner) || "{}"),
    } as typeof defaults;
  } catch {
    return defaults;
  }
}
export function newChannels(owner: string): ChannelConfig {
  const prefs = preferences(owner);
  return {
    ...prefs.channels,
    overrides: { facebook: { location: prefs.location } },
  };
}
export function values(
  product: Partial<ProductCore>,
  channels: ChannelConfig,
  market: Market,
) {
  const o = channels.overrides?.[market];
  return {
    title: o?.title?.trim() || product.title || "",
    description: o?.description?.trim() || product.description || "",
    price: o?.price ?? product.price ?? null,
    category: o?.category?.trim() || product.category || "",
    location: o?.location?.trim() || "",
    delivery: o?.delivery || "Pickup",
    categoryId: o?.categoryId?.trim() || "",
    format: o?.format || "FixedPrice",
  };
}
export function forMarket(
  item: ProductForExport,
  market: Market,
): ProductForExport {
  const v = values(item, item.channels, market);
  const o = item.channels.overrides?.[market];
  const shop = item.channels.shopify;
  return {
    ...item,
    title: v.title,
    description: v.description,
    price: v.price,
    category: v.category,
    channels: {
      ...item.channels,
      ...(market === "shopify"
        ? {
            shopify: {
              ...shop,
              ...(o?.price != null ? { variantPrice: o.price } : {}),
              ...(o?.description?.trim() ? { bodyHtml: "" } : {}),
            },
          }
        : {}),
    },
  };
}
export function facebookText(item: ProductForExport) {
  const v = values(item, item.channels, "facebook");
  return [
    v.title,
    v.price !== null ? "$" + v.price : "",
    v.description,
    item.condition,
    v.category,
    v.location,
    v.delivery,
  ]
    .filter(Boolean)
    .join("\n");
}
export async function generate(market: Market, items: ProductForExport[]) {
  const rows = items.map((item) => forMarket(item, market));
  if (market === "depop") return exportDepopCsv(rows);
  if (market === "shopify") return exportShopifyCsv(rows);
  if (!rows.length) throw Error("No listings selected.");
  return Papa.unparse(
    rows.map((item) => {
      const v = values(item, item.channels, market);
      const urls = item.images.map((i) => i.publicUrl).join("|");
      if (market === "ebay") {
        if (!/^[1-9]\d*$/.test(v.categoryId))
          throw Error("Add an eBay category ID for " + item.title + ".");
        if (v.title.length > 80)
          throw Error(
            "Shorten the eBay title to 80 characters for " + item.title + ".",
          );
        if (item.images.length > 24 || urls.length > 2048)
          throw Error(
            "Reduce the number or length of eBay image links for " +
              item.title +
              ".",
          );
        return {
          Action: "Draft",
          "Custom label (SKU)": item.sku || "",
          "Category ID": v.categoryId,
          Title: v.title,
          UPC: "",
          Price: v.price ?? "",
          Quantity: 1,
          "Item photo URL": urls.replaceAll(" ", "%20"),
          "Condition ID": item.condition
            ? item.condition.toLowerCase() === "new"
              ? "NEW"
              : "USED"
            : "",
          Description: v.description,
          Format: v.format,
        };
      }
      return {
        Title: v.title,
        Price: v.price ?? "",
        Description: v.description,
        Condition: item.condition || "",
        Category: v.category,
        Location: v.location,
        Delivery: v.delivery,
        Photos: urls,
      };
    }),
    { escapeFormulae: true },
  );
}
