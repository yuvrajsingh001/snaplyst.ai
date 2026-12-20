"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { getProductsForExport } from "@/lib/api";
import { supabase } from "@/lib/supabaseClient";
import type { ProductForExport } from "@/lib/types/export";
import { exportDepopCsv, exportShopifyCsv, downloadCsv } from "@/lib/export";

type Catalog = Awaited<ReturnType<typeof getProductsForExport>>;

export default function ProductSelectionModal({
  onClose,
  onDownload,
  platform,
  products,
  listingId,
}: {
  onClose: () => void;
  onDownload: () => void;
  platform: "depop" | "shopify";
  products: Catalog;
  listingId?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [selected, select] = useState(
    () => new Set(listingId ? [listingId] : []),
  );
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  const name = platform === "depop" ? "Depop" : "Shopify";
  const visible = products.filter(({ product }) =>
    listingId
      ? String(product.id) === listingId
      : Boolean(product.metadata?.channels?.[`${platform}Enabled`]),
  );
  const rows = visible.map(({ product, images }) => {
    const enabled = product.metadata?.channels?.[`${platform}Enabled`];
    const missing = [
      !enabled && `Enable ${name}`,
      product.price == null && "Check pricing",
      platform === "depop" &&
        !product.description?.trim() &&
        "Add a description",
      !images.length && "Add photos",
    ]
      .filter(Boolean)
      .join(" · ");
    return { product, images, enabled, missing };
  });
  const eligible = rows.filter(({ enabled }) => enabled);
  const included = eligible.filter(({ product }) =>
    selected.has(String(product.id)),
  );

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus();
    };
  }, []);

  async function save() {
    lock(true);
    warn("");
    try {
      const entries: ProductForExport[] = included.map(
        ({ product, images }) => ({
          ...product,
          channels: product.metadata?.channels ?? {
            depopEnabled: false,
            shopifyEnabled: false,
          },
          images: images.map((image) => ({
            ...image,
            publicUrl: supabase.storage
              .from("product-images")
              .getPublicUrl(image.storage_path).data.publicUrl,
          })),
        }),
      );
      const csv = await (
        platform === "depop" ? exportDepopCsv : exportShopifyCsv
      )(entries);
      downloadCsv(
        csv,
        `${platform}-export-${new Date().toISOString().slice(0, 10)}.csv`,
      );
      onDownload();
      onClose();
    } catch (err) {
      warn(
        err instanceof Error
          ? err.message
          : "Could not download the CSV. Try again.",
      );
    } finally {
      lock(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="export-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="bar">
        <h2 id={titleId}>{name} CSV</h2>
        <button className="secondary" disabled={busy} onClick={onClose}>
          Close
        </button>
      </div>
      {rows.length ? (
        <>
          <p>
            Choose listings to include. Review any missing details before
            importing the CSV into {name}.
          </p>
          {!listingId && eligible.length > 0 && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                select(
                  new Set(
                    included.length === eligible.length
                      ? []
                      : eligible.map(({ product }) => String(product.id)),
                  ),
                )
              }
            >
              {included.length === eligible.length
                ? "Clear selection"
                : "Select all"}
            </button>
          )}
          <ul className="export-rows">
            {rows.map(({ product, images, enabled, missing }) => (
              <li key={product.id}>
                <label>
                  <input
                    type="checkbox"
                    disabled={busy || !enabled}
                    checked={Boolean(
                      enabled && selected.has(String(product.id)),
                    )}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      select((previous) => {
                        const next = new Set(previous);
                        if (checked) next.add(String(product.id));
                        else next.delete(String(product.id));
                        return next;
                      });
                    }}
                  />
                  {images[0] && (
                    <img
                      alt=""
                      src={
                        supabase.storage
                          .from("product-images")
                          .getPublicUrl(images[0].storage_path).data.publicUrl
                      }
                    />
                  )}
                  <span>{product.title || "Untitled listing"}</span>
                </label>
                {missing && (
                  <p>
                    {missing} ·{" "}
                    <Link href={`/products/${product.id}`}>Edit listing</Link>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Enable {name} in a listing’s export settings to include it here.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        className="primary"
        disabled={busy || !included.length}
        onClick={save}
      >
        {busy ? "Preparing CSV…" : `Download CSV (${included.length})`}
      </button>
    </dialog>
  );
}
