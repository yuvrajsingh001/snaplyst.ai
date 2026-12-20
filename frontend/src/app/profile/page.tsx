"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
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
import { planImport, type Batch } from "@/lib/photoImport";

export default function Listings() {
  const router = useRouter(),
    cache = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [pending, setPending] = useState<Batch[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [platform, setPlatform] = useState<"depop" | "shopify" | null>(null);
  const files = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/");
      else setUser(data.session.user);
    });
  }, [router]);
  const {
    data: products = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["catalog", user?.id],
    enabled: !!user,
    queryFn: getProductsForExport,
    refetchOnMount: "always",
  });
  function select(input: HTMLInputElement) {
    const chosen = Array.from(input.files || []);
    input.value = "";
    if (!chosen.length) return;
    const batches = planImport(chosen);
    const skipped =
      chosen.length - batches.reduce((n, b) => n + b.photos.length, 0);
    setPending(batches);
    setStatus(
      skipped ? skipped + " unsupported, hidden or empty files skipped." : "",
    );
  }
  async function upload() {
    if (!user || busy) return;
    setBusy(true);
    let count = 0;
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
        setPending((p) => p.slice(1));
      }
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
  if (!user) return <main className="p-10">Opening listings…</main>;
  return (
    <div className="catalog">
      <header>
        <div className="brand">Snaplyst</div>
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
      </header>
      <main>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1>Listings</h1>
          {products.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {(["depop", "shopify"] as const).map((p) => (
                <button
                  className="secondary"
                  key={p}
                  disabled={busy}
                  onClick={() => setPlatform(p)}
                >
                  Export {p === "depop" ? "Depop" : "Shopify"} CSV
                </button>
              ))}
            </div>
          )}
        </div>
        <input
          hidden
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          ref={files}
          onChange={(e) => select(e.currentTarget)}
        />
        <input
          hidden
          type="file"
          multiple
          {...{ webkitdirectory: "" }}
          ref={folder}
          onChange={(e) => select(e.currentTarget)}
        />
        {!pending.length ? (
          <section className="import">
            <article>
              <h2>One product</h2>
              <p>Select all photos of the same item at once.</p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => files.current?.click()}
              >
                + Choose photos
              </button>
            </article>
            <article>
              <h2>Multiple products</h2>
              <p>
                Choose a parent folder. Each folder containing photos becomes a
                listing.
              </p>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => folder.current?.click()}
              >
                Choose folder
              </button>
            </article>
          </section>
        ) : (
          <section className="preview">
            <h2>Review listings</h2>
            <p>
              Photos will be accessible to anyone with their public image links.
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
        )}
        <p role="status">{status}</p>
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
                          .getPublicUrl(images[0].storage_path).data.publicUrl
                      }
                      alt=""
                    />
                  )}
                  <h2 className="truncate">{product.title}</h2>
                  <p>
                    {images.length} {images.length === 1 ? "photo" : "photos"} ·{" "}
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
                      !confirm("Delete " + product.title + " and its photos?")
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
        {platform && (
          <ProductSelectionModal
            isOpen
            onClose={() => setPlatform(null)}
            platform={platform}
            products={products}
          />
        )}
      </main>
    </div>
  );
}
