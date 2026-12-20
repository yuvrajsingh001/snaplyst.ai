"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { ensureUserExists, deleteStack, getProductsForExport } from "@/lib/api";
import Pro from "@/components/Pro";
import { plan, suggest } from "@/lib/plan";
import { uploadListing } from "@/lib/uploadListing";
import { markets, names } from "@/lib/markets";
import { Mark, MarketTags, Settings, CopyFacebook } from "@/components/Markets";
import ProductSelectionModal from "@/components/export/ProductSelectionModal";
import Workspace, { Recent, type View } from "@/components/Workspace";
import Analytics from "@/components/Analytics";
import { Importer, Thumb } from "@/components/Studio";
import { type Batch } from "@/lib/photoImport";

export default function Listings() {
  const router = useRouter(),
    cache = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [pending, setPending] = useState<Batch[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [platform, setPlatform] = useState<(typeof markets)[number] | null>(
    null,
  );
  const [listingId, scopeExport] = useState<string>();
  const [revising, revise] = useState<Batch[]>([]);
  const [view, go] = useState<View>("Home");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const v = params.get("view");
    if (v === "Exports") scopeExport(params.get("listing") || undefined);
    if (
      v &&
      ["Home", "Pro", "Listings", "Analytics", "Settings", "Exports"].includes(
        v,
      )
    )
      go(v as View);
  }, []);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/");
      else setUser(data.session.user);
    });
  }, [router]);
  const {
    data: products = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ["catalog", user?.id],
    enabled: !!user,
    queryFn: getProductsForExport,
    refetchOnMount: "always",
  });
  const { data: account, refetch: reloadPlan } = useQuery({
    queryKey: ["plan", user?.id],
    queryFn: plan,
    enabled: !!user,
    staleTime: 60000,
  });
  const [ai, setAI] = useState(true);
  useEffect(() => {
    if (user) setAI(localStorage.getItem("ai." + user.id) !== "off");
  }, [user]);
  function changeAI(v: boolean) {
    setAI(v);
    if (user) localStorage.setItem("ai." + user.id, v ? "on" : "off");
  }
  const limited =
    !!account && !account.pro && account.used + pending.length > 100;
  const visibleProducts =
    view === "Exports" && listingId
      ? products.filter(({ product }) => String(product.id) === listingId)
      : products;
  async function upload() {
    if (!user || busy || limited) return;
    setBusy(true);
    let count = 0;
    let created = "";
    try {
      await ensureUserExists();
      for (const batch of pending) {
        setStatus("Creating " + batch.title + "…");

        const { product, images } = await uploadListing(
          user.id,
          batch,
          (done) =>
            setStatus(
              batch.title +
                " · " +
                done +
                " of " +
                batch.photos.length +
                " photos uploaded",
            ),
        );
        created = String(product.id);
        cache.setQueryData(["product", created], product);
        cache.setQueryData(
          ["stackImagesWithUrls", created],
          images.map((img) => ({
            ...img,
            publicUrl: supabase.storage
              .from("product-images")
              .getPublicUrl(img.storage_path).data.publicUrl,
          })),
        );
        count++;
        setPending((p) => p.slice(1));
      }
      if (count === 1) router.push("/products/" + created);
      else go("Listings");
      setStatus(
        count === 1
          ? "Listing created. Open it to add a price and description."
          : count + " listings created.",
      );
    } catch (e) {
      setStatus(
        "Upload stopped. " + (e instanceof Error ? e.message : "Please retry."),
      );
    } finally {
      void reloadPlan();
      void refetch();
      setBusy(false);
    }
  }
  const [editing, onEditing] = useState(false);
  const [session, reset] = useState(0);

  const next = pending.find((b) => !b.suggestion && !b.aiStatus);
  const nextFile = next?.photos[0],
    research = next?.research;
  useEffect(() => {
    if (!account?.pro || !ai || !nextFile || busy) return;
    const controller = new AbortController();
    const file = nextFile;
    const attach = (fields: Partial<Batch>) => {
      if (!controller.signal.aborted)
        setPending((rows) =>
          rows.map((b) =>
            b.photos[0] === file
              ? {
                  ...b,
                  ...fields,
                  title:
                    b.title === b.originalTitle
                      ? fields.suggestion?.title || b.title
                      : b.title,
                }
              : b,
          ),
        );
    };
    (research ?? suggest(file, controller.signal))
      .then((suggestion) => {
        if (!suggestion) throw Error();
        attach({ suggestion });
      })
      .catch(() =>
        attach({
          aiStatus: "Suggestions unavailable. Enter the details manually.",
        }),
      );
    return () => controller.abort();
  }, [account?.pro, ai, busy, nextFile, research]);
  if (!user) return <main className="p-10">Opening listings…</main>;

  return (
    <Workspace
      view={view}
      locked={busy}
      account={user.email || "Guest"}
      go={(v) => {
        if (editing && v === "Home") return;
        if ((pending.length || editing) && !confirm("Discard pending photos?"))
          return;
        if (editing) reset((n) => n + 1);
        onEditing(false);
        setPending([]);
        revise([]);
        scopeExport(undefined);
        setStatus("");
        go(v);
      }}
    >
      <main className="catalog">
        {view === "Pro" ? (
          <Pro
            account={account}
            registered={!user.is_anonymous}
            reload={reloadPlan}
            ai={ai}
            onAI={changeAI}
          />
        ) : view === "Settings" ? (
          <>
            <h1>Settings</h1>
            <Settings owner={user.id} />
            <div className="my-10">
              <div className="flex items-center gap-4 text-sm">
                {user.is_anonymous ? (
                  <Link className="text-blue-700 font-semibold" href="/signup">
                    Create account
                  </Link>
                ) : (
                  user.email
                )}
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (
                      user.is_anonymous &&
                      products.length &&
                      !confirm(
                        "Signing out will end access to your guest listings. Create an account first to keep them. Sign out?",
                      )
                    )
                      return;
                    await supabase.auth.signOut();
                    cache.clear();
                    router.replace("/");
                  }}
                >
                  Sign out
                </button>
              </div>
            </div>
          </>
        ) : view === "Analytics" ? (
          <Analytics
            owner={user.id}
            items={products.map(({ product, images }) => ({
              id: product.id,
              price: product.price,
              channels: product.metadata?.channels,
              title: product.title,
              image:
                images[0] &&
                supabase.storage
                  .from("product-images")
                  .getPublicUrl(images[0].storage_path).data.publicUrl,
            }))}
          />
        ) : view === "Home" ? (
          !pending.length ? (
            <>
              {" "}
              {!editing && account && (
                <button className="planMeter" onClick={() => go("Pro")}>
                  {account.pro
                    ? "Pro · Unlimited products"
                    : account.used + " / 100 products this month · Explore Pro"}
                </button>
              )}
              {account?.pro && !editing && (
                <label className="aiToggle">
                  <input
                    type="checkbox"
                    checked={ai}
                    onChange={(e) => changeAI(e.target.checked)}
                  />
                  Use Google to suggest listing details from each cover photo
                </label>
              )}
              <Importer
                owner={user.id}
                autoSuggest={!!account?.pro && ai}
                key={session}
                onEditing={onEditing}
                initial={revising}
                done={(groups) => {
                  revise([]);
                  setPending(
                    groups.map((b) => ({ ...b, originalTitle: b.title })),
                  );
                }}
              />{" "}
              {!editing && view === "Home" && (
                <Recent
                  items={products
                    .slice(-3)
                    .reverse()
                    .map(({ product, images }) => ({
                      ...product,
                      image: images[0] && (
                        <img
                          alt=""
                          src={
                            supabase.storage
                              .from("product-images")
                              .getPublicUrl(images[0].storage_path).data
                              .publicUrl
                          }
                        />
                      ),
                    }))}
                  open={(i) =>
                    router.push(
                      "/products/" +
                        products[products.length - 1 - i].product.id,
                    )
                  }
                />
              )}
            </>
          ) : (
            <section className="preview">
              <h2>Review listings</h2>
              {limited && (
                <p role="alert">
                  This batch exceeds your monthly allowance.{" "}
                  <button className="text-blue-700" onClick={() => go("Pro")}>
                    View Pro
                  </button>
                </p>
              )}
              <p>
                Photos will be accessible to anyone with their public image
                links.
              </p>
              {pending.map((b, i) => (
                <div key={b.path}>
                  <label className="review-row">
                    <Thumb file={b.photos[0]} />
                    <span title={b.path}>Listing title</span>
                    <input
                      className="rounded-lg border border-gray-400 px-3 py-2 min-w-0 flex-1"
                      value={b.title}
                      disabled={busy}
                      onChange={(e) =>
                        setPending((p) =>
                          p.map((item, j) =>
                            j === i ? { ...item, title: e.target.value } : item,
                          ),
                        )
                      }
                    />
                    {b.photos.length}{" "}
                    {b.photos.length === 1 ? "photo" : "photos"}
                  </label>
                  {b.suggestion ? (
                    <section className="aiDraft">
                      <label>
                        Description
                        <textarea
                          value={b.suggestion.description}
                          onChange={(e) =>
                            setPending((prev) =>
                              prev.map((x) =>
                                x === b
                                  ? {
                                      ...b,
                                      suggestion: {
                                        ...b.suggestion!,
                                        description: e.target.value,
                                      },
                                    }
                                  : x,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        Price (AUD)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={b.suggestion.price ?? ""}
                          onChange={(e) =>
                            setPending((prev) =>
                              prev.map((x) =>
                                x === b
                                  ? {
                                      ...b,
                                      suggestion: {
                                        ...b.suggestion!,
                                        price: e.target.value
                                          ? Number(e.target.value)
                                          : null,
                                      },
                                    }
                                  : x,
                              ),
                            )
                          }
                        />
                      </label>
                      <small>
                        {b.suggestion.sources.length
                          ? "AI suggestions · Check the comparisons before saving."
                          : "Based on the photo only. No verified price available."}
                      </small>
                      <div>
                        {b.suggestion.sources.map((source, j) => (
                          <a
                            key={j}
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {source.title}
                          </a>
                        ))}
                      </div>
                      {b.suggestion.searchEntry && (
                        <iframe
                          sandbox="allow-popups allow-popups-to-escape-sandbox"
                          title="Google search suggestions"
                          srcDoc={b.suggestion.searchEntry}
                        />
                      )}
                    </section>
                  ) : (
                    account?.pro &&
                    ai &&
                    !busy && (
                      <p>
                        {b.aiStatus ||
                          "Preparing suggestions… You can create the listing now to skip."}
                      </p>
                    )
                  )}
                </div>
              ))}
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  disabled={
                    busy ||
                    limited ||
                    pending.some(
                      (b) => !b.title.trim() || (b.suggestion?.price ?? 0) < 0,
                    )
                  }
                  className="primary"
                  onClick={upload}
                >
                  Create {pending.length}{" "}
                  {pending.length === 1 ? "listing" : "listings"}
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    revise(pending);
                    setPending([]);
                    onEditing(true);
                    setStatus("");
                  }}
                >
                  Edit photos
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    revise([]);
                    setPending([]);
                    setStatus("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </section>
          )
        ) : (
          <>
            <div className="bar">
              <h1>{view}</h1>
              <button className="primary" onClick={() => go("Home")}>
                ＋ New listing
              </button>
              {view === "Exports" && listingId && (
                <Link
                  href="/profile?view=Exports"
                  className="secondary"
                  onClick={() => scopeExport(undefined)}
                >
                  All listings
                </Link>
              )}
              {view === "Exports" && visibleProducts.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                  {markets.map((p) => (
                    <button
                      className="secondary"
                      key={p}
                      disabled={busy || isFetching || !!error}
                      onClick={() => setPlatform(p)}
                    >
                      <Mark market={p} />
                      Export {names[p]} CSV
                    </button>
                  ))}
                </div>
              )}
            </div>
            {view === "Exports" && visibleProducts.length > 0 && (
              <p>
                {listingId
                  ? "Choose a marketplace for this listing."
                  : "Choose a marketplace and select the listings to download."}{" "}
                Review eBay drafts in Seller Hub. Copy Facebook listings
                manually.
              </p>
            )}
            {!visibleProducts.length && !isLoading && !error && (
              <p>
                {listingId
                  ? "This listing could not be found."
                  : "Create a listing to get started."}
              </p>
            )}
            {error && <p role="alert">{error.message}</p>}
            {isLoading ? (
              <p>Loading listings…</p>
            ) : (
              <div className="cards">
                {[...visibleProducts].reverse().map(({ product, images }) => (
                  <article key={product.id}>
                    <Link href={"/products/" + product.id}>
                      {images[0] && (
                        <img
                          src={
                            supabase.storage
                              .from("product-images")
                              .getPublicUrl(images[0].storage_path).data
                              .publicUrl
                          }
                          alt=""
                        />
                      )}
                      <h2 className="truncate">{product.title}</h2>
                      <p>
                        {images.length}{" "}
                        {images.length === 1 ? "photo" : "photos"} ·{" "}
                        {product.price == null
                          ? "Add price"
                          : product.currency +
                            " " +
                            Number(product.price).toFixed(2)}
                      </p>
                    </Link>
                    <MarketTags config={product.metadata?.channels} />
                    {view === "Exports" &&
                      product.metadata?.channels?.facebookEnabled && (
                        <CopyFacebook
                          item={{
                            ...product,
                            channels: product.metadata.channels,
                            images: [],
                          }}
                        />
                      )}
                    <button
                      className="text-sm text-red-700"
                      disabled={busy}
                      onClick={async () => {
                        if (
                          !confirm(
                            "Delete " + product.title + " and its photos?",
                          )
                        )
                          return;
                        setBusy(true);
                        try {
                          await deleteStack(product.id);
                          await refetch();
                          setStatus("");
                        } catch {
                          setStatus("Could not delete listing.");
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Delete
                    </button>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
        {status && <p role="status">{status}</p>}
        {platform && (
          <ProductSelectionModal
            listingId={listingId}
            onDownload={() => setStatus("CSV download started.")}
            onClose={() => setPlatform(null)}
            platform={platform}
            products={products}
          />
        )}
      </main>
    </Workspace>
  );
}
