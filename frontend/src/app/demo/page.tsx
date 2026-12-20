"use client";

import { useState } from "react";
import { downloadCsv, exportDepopCsv, exportShopifyCsv } from "@/lib/export";
import type { ProductForExport } from "@/lib/types/export";

export default function Demo() {
  const [items, setItems] = useState<ProductForExport[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(channel: "Depop" | "Shopify") {
    setBusy(true);
    try {
      const generate = channel === "Depop" ? exportDepopCsv : exportShopifyCsv;
      downloadCsv(await generate(items), channel.toLowerCase() + ".csv");
      setStatus(channel + " download started.");
    } catch {
      setStatus("Could not generate the CSV. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 px-5 py-10">
      <div className="mx-auto max-w-5xl">
        <p className="font-bold text-indigo-700">Snaplyst / Local workspace</p>
        <h1 className="mt-6 text-3xl font-bold">Prepare your listings</h1>
        <p className="mt-2 mb-7 text-slate-600">
          Add products, then download a marketplace CSV. This list clears when
          you reload.
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <form
            className="rounded-xl border bg-white p-6 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              const field = (name: string) =>
                String(data.get(name) ?? "").trim();
              const title = field("Title"),
                url = field("Photo URL"),
                id = crypto.randomUUID();
              if (!title || !field("Description"))
                return setStatus("Enter a title and description.");
              setItems([
                ...items,
                {
                  id,
                  title,
                  description: field("Description"),
                  price: Number(field("Price")),
                  brand: field("Brand"),
                  size: field("Size"),
                  images: url
                    ? [{ id, storage_path: url, publicUrl: url }]
                    : [],
                  channels: { depopEnabled: true, shopifyEnabled: true },
                },
              ]);
              form.reset();
              setStatus("Added " + title);
            }}
          >
            {[
              "Title",
              "Description",
              "Price",
              "Brand",
              "Size",
              "Photo URL",
            ].map((name) => (
              <label key={name} className="text-sm font-semibold">
                {name}
                <input
                  className="block w-full border border-slate-300 rounded-md mt-1 p-2 font-normal"
                  name={name}
                  required={["Title", "Description", "Price"].includes(name)}
                  type={
                    name === "Price"
                      ? "number"
                      : name === "Photo URL"
                        ? "url"
                        : "text"
                  }
                  min="0.01"
                  step="0.01"
                  pattern={name === "Photo URL" ? "https://.+" : undefined}
                  placeholder={
                    name === "Photo URL"
                      ? "Optional public HTTPS link"
                      : undefined
                  }
                />
              </label>
            ))}
            <button className="bg-indigo-700 text-white rounded-lg p-3 font-semibold">
              Add listing
            </button>
          </form>
          <section className="rounded-xl border bg-white p-6 self-start">
            <h2 className="text-xl font-semibold">Listings ({items.length})</h2>
            {!items.length && (
              <p className="text-slate-600 my-5">
                Your added products will appear here.
              </p>
            )}
            {items.map((item) => (
              <div key={item.id} className="flex gap-3 border-b py-4">
                <span className="flex-1 break-all">{item.title}</span>
                {item.price?.toFixed(2)}
                <button
                  className="text-red-700"
                  aria-label={"Remove " + item.title}
                  onClick={() => {
                    setItems(items.filter((i) => i.id !== item.id));
                    setStatus("");
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2 my-5">
              {(["Depop", "Shopify"] as const).map((channel) => (
                <button
                  key={channel}
                  disabled={busy || !items.length}
                  className="rounded-lg bg-slate-900 text-white px-4 py-3 disabled:opacity-50"
                  onClick={() => save(channel)}
                >
                  {channel} CSV
                </button>
              ))}
            </div>
            <p role="status" className="text-indigo-800">
              {status}
            </p>
            <p className="mt-4 text-sm text-slate-600">
              Review channel-specific fields before importing. Depop uses the
              description as the listing text. 
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
