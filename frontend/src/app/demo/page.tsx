"use client";
import { useState } from "react";
import Pro from "@/components/Pro";
import Link from "next/link";
import Workspace, { Recent, type View } from "@/components/Workspace";
import { Importer, Thumb } from "@/components/Studio";
import Analytics from "@/components/Analytics";
import type { Batch } from "@/lib/photoImport";
import { markets, names, newChannels, generate, values } from "@/lib/markets";
import {
  Mark,
  MarketTags,
  CopyFacebook,
  Settings,
  LocalMarkets,
} from "@/components/Markets";
import { downloadCsv } from "@/lib/export";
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
    channels: newChannels("local"),
  };
}
export default function Demo() {
  const monthKey = () =>
    "snaplyst.demo.usage." + new Date().toISOString().slice(0, 7);
  const [used, setUsed] = useState(0);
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
    if (editing && v === "Home") return;
    if ((editing || queue.length) && !confirm("Discard unsaved changes?"))
      return;
    if (editing) reset((n) => n + 1);
    onEditing(false);
    edit([]);
    tell("");
    scopeExport(undefined);
    go(v);
  }
  async function save(channel: (typeof markets)[number]) {
    lock(true);
    try {
      const selected = visibleItems.filter((i) => {
        const v = values(i, i.channels, channel);
        return (
          i.channels[(channel + "Enabled") as keyof typeof i.channels] &&
          v.price != null &&
          (channel !== "depop" || v.description.trim())
        );
      });
      if (!selected.length)
        return tell(
          "Enable " +
            names[channel] +
            " and fill in the listing price" +
            (channel === "depop" ? " and description" : "") +
            " before exporting.",
        );
      downloadCsv(await generate(channel, selected), channel + ".csv");
      tell(names[channel] + " download started.");
    } catch (e) {
      tell(e instanceof Error ? e.message : "Could not generate CSV");
    } finally {
      lock(false);
    }
  }
  const [editing, onEditing] = useState(false);
  const [session, reset] = useState(0);
  return (
    <Workspace
      view={item ? "Listings" : view}
      go={navigate}
      locked={busy}
      account="Local workspace"
    >
      <main className="catalog">
        {item ? (
          <form
            key={item.id}
            onChange={(e) => {
              const form = new FormData(e.currentTarget);
              edit([
                {
                  ...item,
                  title: String(form.get("Title") || ""),
                  description: String(form.get("Description") || ""),
                  price: form.get("Price") ? Number(form.get("Price")) : null,
                },
                ...queue.slice(1),
              ]);
            }}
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
                channels: JSON.parse(field("channels")),
              };
              if (!items.some((i) => i.id === updated.id)) {
                let count = used;
                try {
                  count = Number(localStorage.getItem(monthKey()) || 0);
                } catch {}
                if (count >= 100)
                  return tell("Monthly limit reached. Sign in to explore Pro.");
                setUsed(count + 1);
                try {
                  localStorage.setItem(monthKey(), String(count + 1));
                } catch {}
              }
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
                  <div className="emptyPhoto">No photos added</div>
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
                        rows={2}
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
                <LocalMarkets item={item} />
                <button className="primary">Save listing</button>
              </div>
            </div>
          </form>
        ) : view === "Analytics" ? (
          <Analytics owner="local" items={items} />
        ) : view === "Pro" ? (
          <Pro />
        ) : view === "Settings" ? (
          <>
            <h1>Settings</h1>
            <Settings owner="local" />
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
            {view === "Home" ? (
              <>
                <Importer
                  local
                  key={session}
                  onEditing={onEditing}
                  done={(groups) => {
                    pick(0);
                    edit(groups.map(draft));
                  }}
                />
                {!editing && view === "Home" && (
                  <Recent
                    items={items.slice(0, 3).map((i) => ({
                      ...i,
                      image: i.photos[0] && <Thumb file={i.photos[0]} />,
                    }))}
                    open={(i) => {
                      pick(0);
                      edit([items[i]]);
                    }}
                  />
                )}
                {!editing && view === "Home" && (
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
                    markets.map((c) => (
                      <button
                        key={c}
                        className="secondary"
                        disabled={busy || !visibleItems.length}
                        onClick={() => save(c)}
                      >
                        <Mark market={c} />
                        {names[c]} CSV
                      </button>
                    ))}
                </div>
                <p>
                  {view === "Exports"
                    ? `${listingId ? "Export this listing" : "Export eligible listings"} as CSVs. eBay drafts require a category ID. Use the Facebook sheet to create listings manually.`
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
                      <MarketTags config={i.channels} />
                      {view === "Exports" && i.channels.facebookEnabled && (
                        <CopyFacebook item={i} />
                      )}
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
