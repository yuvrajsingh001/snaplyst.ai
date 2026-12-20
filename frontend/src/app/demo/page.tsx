"use client";
import { useState } from "react";
import Link from "next/link";
import Workspace, { type View } from "@/components/Workspace";
import { Importer, Thumb } from "@/components/Studio";
import Analytics from "@/components/Analytics";
import type { Batch } from "@/lib/photoImport";
import { downloadCsv, exportDepopCsv, exportShopifyCsv } from "@/lib/export";
import type { ProductForExport } from "@/lib/types/export";
type Item = ProductForExport & { photos: File[] };
function draft(batch: Batch): Item {
  return {
    id: crypto.randomUUID(),
    title: batch.title,
    description: "",
    price: null,
    images: [],
    photos: batch.photos,
    channels: { depopEnabled: true, shopifyEnabled: true },
  };
}
export default function Demo() {
  const [items, set] = useState<Item[]>([]),
    [view, go] = useState<View>("Home"),
    [queue, edit] = useState<Item[]>([]),
    [index, pick] = useState(0),
    [status, tell] = useState(""),
    [busy, lock] = useState(false),
    [listingId, scopeExport] = useState<string>();
  const visibleItems =
    view === "Exports" && listingId
      ? items.filter((entry) => entry.id === listingId)
      : items;
  const item = queue[0];
  function navigate(v: View) {
    if (editing && v === "Photo studio") return;
    if ((editing || queue.length) && !confirm("Discard unsaved changes?"))
      return;
    if (editing) reset((n) => n + 1);
    onEditing(false);
    edit([]);
    tell("");
    scopeExport(undefined);
    go(v);
  }
  async function save(channel: "Depop" | "Shopify") {
    lock(true);
    try {
      const selected = visibleItems.filter(
        (i) =>
          i.price != null &&
          (channel === "Depop"
            ? i.channels.depopEnabled && Boolean(i.description?.trim())
            : i.channels.shopifyEnabled),
      );
      if (!selected.length)
        return tell(
          "Enable " +
            channel +
            " and add a price" +
            (channel === "Depop" ? " and description" : "") +
            " before exporting.",
        );
      downloadCsv(
        await (channel === "Depop" ? exportDepopCsv : exportShopifyCsv)(
          selected,
        ),
        channel.toLowerCase() + ".csv",
      );
      tell(channel + " download started.");
    } catch {
      tell("Could not generate the CSV. Check your connection and retry.");
    } finally {
      lock(false);
    }
  }
  const [editing, onEditing] = useState(false);
  const [session, reset] = useState(0);
  return (
    <Workspace
      view={item ? "Listings" : editing ? "Photo studio" : view}
      go={navigate}
      locked={busy}
      account="Local workspace"
    >
      <main className="catalog">
        {item ? (
          <form
            key={item.id}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(
                  e.currentTarget,
                  (e.nativeEvent as SubmitEvent).submitter,
                ),
                field = (key: string) => String(data.get(key) ?? "").trim(),
                url = field("Photo URL");
              if (!field("Title")) return tell("Enter a title.");
              const updated = {
                ...item,
                title: field("Title"),
                description: field("Description"),
                price: field("Price") ? Number(field("Price")) : null,
                brand: field("Brand"),
                size: field("Size"),
                condition: field("Condition"),
                colour1: field("Color"),
                images: url
                  ? [{ id: item.id, storage_path: url, publicUrl: url }]
                  : [],
                channels: {
                  depopEnabled: data.has("Depop"),
                  shopifyEnabled: data.has("Shopify"),
                },
              };
              set([updated, ...items.filter((i) => i.id !== item.id)]);
              edit(queue.slice(1));
              pick(0);
              tell("");
              const exporting = data.get("export") === "yes";
              scopeExport(exporting ? updated.id : undefined);
              go(exporting ? "Exports" : "Listings");
            }}
          >
            <div className="bar">
              <h1>Edit listing</h1>
              <button className="secondary">Save listing</button>
              {queue.length === 1 && (
                <button className="primary" name="export" value="yes">
                  Export CSVs
                </button>
              )}
            </div>
            <div className="spread">
              <div className="gallery">
                {item.photos.length ? (
                  <>
                    <Thumb file={item.photos[index]} />
                    <div className="strip">
                      {item.photos.map((file, i) => (
                        <button
                          type="button"
                          key={i}
                          aria-pressed={index === i}
                          onClick={() => pick(i)}
                        >
                          <Thumb file={file} />
                        </button>
                      ))}
                    </div>
                    <a
                      className="text-blue-700"
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        const url = URL.createObjectURL(item.photos[index]),
                          a = document.createElement("a");
                        a.href = url;
                        a.download = item.photos[index].name;
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(url), 5000);
                      }}
                    >
                      Download photo
                    </a>
                  </>
                ) : (
                  <div className="prints" />
                )}
                <p>
                  Local drafts clear on reload. Only public photo URLs are
                  included in CSVs.
                </p>
              </div>
              <div className="fields">
                <h2>Listing details</h2>
                {Object.entries({
                  Title: item.title,
                  Price: item.price,
                  Size: item.size,
                  Condition: item.condition,
                  Color: item.colour1,
                  Description: item.description,
                  Brand: item.brand,
                  "Photo URL": item.images[0]?.publicUrl,
                }).map(([name, value]) => (
                  <label key={name}>
                    {name}
                    {name === "Description" ? (
                      <textarea
                        name={name}
                        rows={4}
                        defaultValue={value ?? ""}
                      />
                    ) : (
                      <input
                        name={name}
                        defaultValue={value ?? ""}
                        required={name === "Title"}
                        type={
                          name === "Price"
                            ? "number"
                            : name === "Photo URL"
                              ? "url"
                              : "text"
                        }
                        min=".01"
                        step=".01"
                        pattern={
                          name === "Photo URL" ? "https://.+" : undefined
                        }
                        placeholder={
                          name === "Photo URL"
                            ? "Optional public HTTPS link"
                            : undefined
                        }
                      />
                    )}
                  </label>
                ))}
                <h2>Export to</h2>
                {["Depop", "Shopify"].map((name) => (
                  <label className="channel" key={name}>
                    <input
                      type="checkbox"
                      name={name}
                      defaultChecked={
                        name === "Depop"
                          ? item.channels.depopEnabled
                          : item.channels.shopifyEnabled
                      }
                    />
                    {name}
                  </label>
                ))}
                <button className="primary">Save listing</button>
              </div>
            </div>
          </form>
        ) : view === "Analytics" ? (
          <Analytics owner="local" items={items} />
        ) : view === "Settings" ? (
          <>
            <h1>Local workspace</h1>
            <p>Listings clear on reload. Sign in to save listings online.</p>
            <Link href="/login" className="primary">
              Log in
            </Link>{" "}
            <Link href="/signup" className="secondary">
              Sign up
            </Link>
          </>
        ) : (
          <>
            {view === "Home" || view === "Photo studio" ? (
              <>
                <Importer
                  local
                  key={session}
                  onEditing={onEditing}
                  studio={view === "Photo studio"}
                  done={(groups) => {
                    pick(0);
                    edit(groups.map(draft));
                  }}
                />
                {!editing && (
                  <div className="flex gap-6 mt-8 text-blue-700 text-sm">
                    <button
                      onClick={() =>
                        edit([draft({ title: "", photos: [], path: "" })])
                      }
                    >
                      Create a listing without photos
                    </button>
                    <Link href="/login">Log in</Link>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="bar">
                  <h1>{view}</h1>
                  <button className="primary" onClick={() => go("Home")}>
                    ＋ New listing
                  </button>
                  {view === "Exports" && listingId && (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => {
                        scopeExport(undefined);
                        tell("");
                      }}
                    >
                      All listings
                    </button>
                  )}
                  {view === "Exports" &&
                    (["Depop", "Shopify"] as const).map((c) => (
                      <button
                        key={c}
                        className="secondary"
                        disabled={busy || !visibleItems.length}
                        onClick={() => save(c)}
                      >
                        {c} CSV
                      </button>
                    ))}
                </div>
                <p>
                  {view === "Exports"
                    ? `${listingId ? "Export this listing" : "Export eligible listings"} to a CSV, then import it into the marketplace. Add a price for export and a description for Depop.`
                    : "Local listings clear on reload. Open a listing to edit its details."}
                </p>
                <div className="cards">
                  {visibleItems.map((i) => (
                    <article key={i.id}>
                      <button
                        className="w-full text-left"
                        onClick={() => {
                          pick(0);
                          edit([i]);
                        }}
                      >
                        {i.photos[0] && <Thumb file={i.photos[0]} />}
                        <h2>{i.title}</h2>
                        {i.price == null
                          ? "Add price"
                          : `$${i.price.toFixed(2)}`}
                      </button>
                      {view === "Listings" && (
                        <button
                          className="text-red-700 text-sm"
                          onClick={() => {
                            if (confirm(`Remove ${i.title}?`))
                              set(items.filter((x) => x !== i));
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        <p role="status">{status}</p>
      </main>
    </Workspace>
  );
}
