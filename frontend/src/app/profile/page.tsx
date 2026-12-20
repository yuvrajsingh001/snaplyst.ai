"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import {
  createStack,
  createProductImage,
  deleteStack,
  getProductsForExport,
  uploadToSupabaseStorage,
} from "@/lib/api";
import ProductSelectionModal from "@/components/export/ProductSelectionModal";
import Workspace, { type View } from "@/components/Workspace";
import Analytics from "@/components/Analytics";
import { Importer } from "@/components/Studio";
import { type Batch } from "@/lib/photoImport";

export default function Listings() {
  const router = useRouter(),
    cache = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [pending, setPending] = useState<Batch[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [platform, setPlatform] = useState<"depop" | "shopify" | null>(null);
  const [view, go] = useState<View>("Home");
  useEffect(() => {
    const v = new URLSearchParams(location.search).get("view");
    if (
      v &&
      [
        "Home",
        "Photo studio",
        "Listings",
        "Analytics",
        "Settings",
        "Exports",
      ].includes(v)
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
  async function upload() {
    if (!user || busy) return;
    setBusy(true);
    let count = 0;
    let created = "";
    try {
      for (const batch of pending) {
        setStatus("Creating " + batch.title + "…");
        const stack = await createStack({
          title: batch.title.trim(),
          metadata: { channels: { depopEnabled: true, shopifyEnabled: true } },
        });
        try {
          for (const [i, file] of batch.photos.entries()) {
            setStatus(
              batch.title +
                " · Uploading photo " +
                (i + 1) +
                " of " +
                batch.photos.length,
            );
            const path =
              user.id +
              "/" +
              crypto.randomUUID() +
              "." +
              file.type.split("/")[1];
            await uploadToSupabaseStorage(file, path);
            try {
              await createProductImage({
                stack_id: stack.id,
                storage_path: path,
                filename: file.name,
              });
            } catch (e) {
              await supabase.storage.from("product-images").remove([path]);
              throw e;
            }
          }
        } catch (e) {
          await deleteStack(stack.id);
          throw e;
        }
        count++;
        created = String(stack.id);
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
      await refetch();
      setBusy(false);
    }
  }
  const [editing, onEditing] = useState(false);
  const [session, reset] = useState(0);
  if (!user) return <main className="p-10">Opening listings…</main>;

  return (
    <Workspace
      view={editing ? "Photo studio" : view}
      locked={busy}
      account={user.email || "Guest"}
      go={(v) => {
        if (editing && v === "Photo studio") return;
        if ((pending.length || editing) && !confirm("Discard pending photos?"))
          return;
        if (editing) reset((n) => n + 1);
        onEditing(false);
        setPending([]);
        setStatus("");
        go(v);
      }}
    >
      <main className="catalog">
        {view === "Settings" ? (
          <>
            <h1>Settings</h1>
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
              title: product.title,
              image:
                images[0] &&
                supabase.storage
                  .from("product-images")
                  .getPublicUrl(images[0].storage_path).data.publicUrl,
            }))}
          />
        ) : view === "Home" || view === "Photo studio" ? (
          !pending.length ? (
            <Importer
              key={session}
              onEditing={onEditing}
              done={setPending}
              studio={view === "Photo studio"}
            />
          ) : (
            <section className="preview">
              <h2>Review listings</h2>
              <p>
                Photos will be accessible to anyone with their public image
                links.
              </p>
              {pending.map((b, i) => (
                <label
                  key={b.path}
                  className="flex items-center gap-3 py-2 flex-wrap"
                >
                  <span className="break-all">{b.path || "Product title"}</span>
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
                  {b.photos.length} {b.photos.length === 1 ? "photo" : "photos"}
                </label>
              ))}
              <div className="mt-4 flex gap-4">
                <button
                  disabled={busy || pending.some((b) => !b.title.trim())}
                  className="primary"
                  onClick={upload}
                >
                  Create {pending.length}{" "}
                  {pending.length === 1 ? "listing" : "listings"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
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
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h1>{view}</h1>
              <button className="primary" onClick={() => go("Home")}>
                ＋ New listing
              </button>
              {products.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                  {(["depop", "shopify"] as const).map((p) => (
                    <button
                      className="secondary"
                      key={p}
                      disabled={busy || isFetching || !!error}
                      onClick={() => setPlatform(p)}
                    >
                      Export {p === "depop" ? "Depop" : "Shopify"} CSV
                    </button>
                  ))}
                </div>
              )}
            </div>
            {!products.length && !isLoading && (
              <p>Create a listing to get started.</p>
            )}
            {error && <p role="alert">{error.message}</p>}
            {isLoading ? (
              <p>Loading listings…</p>
            ) : (
              <div className="cards">
                {[...products].reverse().map(({ product, images }) => (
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
            isOpen
            onClose={() => setPlatform(null)}
            platform={platform}
            products={products}
          />
        )}
      </main>
    </Workspace>
  );
}
