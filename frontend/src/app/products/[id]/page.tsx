"use client";

import Workspace from "@/components/Workspace";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { ensureUserExists } from "@/lib/api";
import type { User } from "@supabase/supabase-js";
import {
  useProduct,
  useStackImagesWithUrls,
  useUpdateProductWithChannels,
} from "@/lib/hooks";
import type { ProductCore, ChannelConfig } from "@/lib/types/product";
import DepopSettingsDrawer from "@/components/channels/DepopSettingsDrawer";
import ShopifySettingsDrawer from "@/components/channels/ShopifySettingsDrawer";
import {
  CONDITION_OPTIONS,
  SIZE_OPTIONS,
  COLOUR_OPTIONS,
} from "@/lib/constants/dropdowns";

export default function ProductEditorPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params?.id as string;

  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string>("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Form state for general fields
  const [generalFields, setGeneralFields] = useState<Partial<ProductCore>>({
    title: "",
    description: "",
    price: null,
    compareAtPrice: null,
    brand: null,
    condition: null,
    size: null,
    colour1: null,
    colour2: null,
    tags: [],
    sku: null,
    weight: null,
    weightUnit: "g",
    category: null,
  });

  // Channel configuration state
  const [channelConfig, setChannelConfig] = useState<ChannelConfig>({
    depopEnabled: false,
    shopifyEnabled: false,
    depop: {},
    shopify: {},
  });

  // Drawer states
  const [depopDrawerOpen, setDepopDrawerOpen] = useState(false);
  const [shopifyDrawerOpen, setShopifyDrawerOpen] = useState(false);

  // Hero image selection
  const [heroImageId, setHeroImageId] = useState<string | null>(null);

  // React Query hooks
  const {
    data: product,
    isLoading: isLoadingProduct,
    error: productError,
  } = useProduct(productId);

  const {
    data: imagesWithUrls = [],
    isLoading: isLoadingImages,
    error: imagesError,
  } = useStackImagesWithUrls(productId);

  const updateProductMutation = useUpdateProductWithChannels();

  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push("/");
        return;
      }

      setUser(session.user);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event: string, session: any) => {
      if (!session) {
        router.push("/");
      } else {
        setUser(session.user);
      }
    });

    return () => subscription.unsubscribe();
  }, [router]);

  // Ensure profile exists on mount
  useEffect(() => {
    const initializeProfile = async () => {
      if (!user) return;

      try {
        await ensureUserExists();
      } catch (err) {
        console.error("Failed to initialize profile:", err);
        setError(
          err instanceof Error ? err.message : "Failed to initialize profile",
        );
      }
    };

    if (user) {
      initializeProfile();
    }
  }, [user]);

  // Update form state when product data loads
  useEffect(() => {
    if (product) {
      setGeneralFields({
        title: product.title || "",
        description: product.description || "",
        price: product.price,
        compareAtPrice: product.compareAtPrice || null,
        brand: product.brand || null,
        condition: product.condition || null,
        size: product.size || null,
        colour1: product.colour1 || null,
        colour2: product.colour2 || null,
        tags: product.tags || [],
        sku: product.sku || null,
        weight: product.weight || null,
        weightUnit: product.weightUnit || "g",
        category: product.category || null,
      });

      const channels = product.metadata?.channels || {
        depopEnabled: false,
        shopifyEnabled: false,
        depop: {},
        shopify: {},
      };
      setChannelConfig(channels);
    }
  }, [product]);

  // Set error from query errors
  useEffect(() => {
    if (productError) {
      setError(
        productError instanceof Error
          ? productError.message
          : "Failed to load product",
      );
    } else if (imagesError) {
      setError(
        imagesError instanceof Error
          ? imagesError.message
          : "Failed to load images",
      );
    }
  }, [productError, imagesError]);

  // Set loading state
  useEffect(() => {
    setIsLoading(isLoadingProduct || isLoadingImages);
  }, [isLoadingProduct, isLoadingImages]);

  const handleSave = async (exporting = false) => {
    if (!productId) return;

    // Validation
    if (!generalFields.title || generalFields.title.trim() === "") {
      setError("Title is required");
      return;
    }

    if (generalFields.price != null && generalFields.price < 0) {
      setError("Price must be zero or more.");
      return;
    }

    try {
      setError("");
      setSaveSuccess(false);

      await updateProductMutation.mutateAsync({
        productId,
        updates: {
          ...generalFields,
          channels: channelConfig,
        },
      });

      setSaveSuccess(true);
      if (exporting)
        router.push(
          "/profile?view=Exports&listing=" + encodeURIComponent(productId),
        );
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to update product:", err);
      setError(err instanceof Error ? err.message : "Failed to update product");
    }
  };

  const handleTagsChange = (value: string) => {
    const tags = value
      .split(",")
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);
    setGeneralFields({ ...generalFields, tags });
  };

  const handleDepopFieldsChange = (depopFields: any) => {
    setChannelConfig({
      ...channelConfig,
      depop: depopFields,
    });
  };

  const handleShopifyFieldsChange = (shopifyFields: any) => {
    setChannelConfig({
      ...channelConfig,
      shopify: shopifyFields,
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-black">
        <div className="text-zinc-600 dark:text-zinc-400">Loading...</div>
      </div>
    );
  }

  if (error && !product) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-black">
        <div className="text-center">
          <h2 className="mb-4 text-xl font-bold text-red-600 dark:text-red-400">
            Error
          </h2>
          <p className="mb-4 text-zinc-600 dark:text-zinc-400">{error}</p>
          <button
            onClick={() => router.push("/profile")}
            className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Back to Profile
          </button>
        </div>
      </div>
    );
  }

  const current =
    imagesWithUrls.find((i) => i.id === heroImageId) || imagesWithUrls[0];
  return (
    <Workspace view="Listings" account={user?.email || "Guest"}>
      <main className="editor">
        <div className="bar">
          <h1>Edit listing</h1>
          {saveSuccess && <span role="status">✓ Saved</span>}
          <button
            className="secondary"
            disabled={updateProductMutation.isPending}
            onClick={() => handleSave()}
          >
            Save listing
          </button>
          <button
            className="primary"
            disabled={updateProductMutation.isPending}
            onClick={() => handleSave(true)}
          >
            Save and choose export
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="spread">
          <div className="gallery">
            {current && (
              <img src={current.publicUrl} alt={generalFields.title} />
            )}
            <div className="strip">
              {imagesWithUrls.map((img, i) => (
                <button
                  key={img.id}
                  aria-pressed={current?.id === img.id}
                  onClick={() => setHeroImageId(img.id)}
                >
                  <img src={img.publicUrl} alt={"Photo " + (i + 1)} />
                </button>
              ))}
            </div>
          </div>
          <div className="fields">
            <h2>Listing details</h2>
            {/* Title */}
            <div>
              <label
                htmlFor="listing-title"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
              >
                Title *
              </label>
              <input
                id="listing-title"
                type="text"
                value={generalFields.title || ""}
                onChange={(e) =>
                  setGeneralFields({ ...generalFields, title: e.target.value })
                }
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                placeholder="Product title"
                required
              />
            </div>
            {/* Price & Compare At Price */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="listing-price"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Price ({product?.currency || "AUD"})
                </label>
                <input
                  id="listing-price"
                  type="number"
                  value={generalFields.price ?? ""}
                  onChange={(e) =>
                    setGeneralFields({
                      ...generalFields,
                      price: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  min="0"
                  step="0.01"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label
                  htmlFor="listing-compare-price"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Compare At Price
                </label>
                <input
                  id="listing-compare-price"
                  type="number"
                  value={generalFields.compareAtPrice ?? ""}
                  onChange={(e) =>
                    setGeneralFields({
                      ...generalFields,
                      compareAtPrice: e.target.value
                        ? parseFloat(e.target.value)
                        : null,
                    })
                  }
                  min="0"
                  step="0.01"
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                  placeholder="0.00"
                />
              </div>
            </div>
            {/* Size */}
            <div>
              <label
                htmlFor="listing-size"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
              >
                Size
              </label>
              <select
                id="listing-size"
                value={generalFields.size || ""}
                onChange={(e) =>
                  setGeneralFields({
                    ...generalFields,
                    size: e.target.value || null,
                  })
                }
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
              >
                <option value="">Select size</option>
                {SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
            {/* Condition */}
            <div>
              <label
                htmlFor="listing-condition"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
              >
                Condition
              </label>
              <select
                id="listing-condition"
                value={generalFields.condition || ""}
                onChange={(e) =>
                  setGeneralFields({
                    ...generalFields,
                    condition: e.target.value || null,
                  })
                }
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
              >
                <option value="">Select condition</option>
                {CONDITION_OPTIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>
            {/* Colour 1 & Colour 2 */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="listing-colour-one"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Colour 1
                </label>
                <select
                  id="listing-colour-one"
                  value={generalFields.colour1 || ""}
                  onChange={(e) =>
                    setGeneralFields({
                      ...generalFields,
                      colour1: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                >
                  <option value="">Select colour</option>
                  {COLOUR_OPTIONS.map((colour) => (
                    <option key={colour} value={colour}>
                      {colour}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="listing-colour-two"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Colour 2
                </label>
                <select
                  id="listing-colour-two"
                  value={generalFields.colour2 || ""}
                  onChange={(e) =>
                    setGeneralFields({
                      ...generalFields,
                      colour2: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                >
                  <option value="">Select colour</option>
                  {COLOUR_OPTIONS.map((colour) => (
                    <option key={colour} value={colour}>
                      {colour}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {/* Description */}
            <div>
              <label
                htmlFor="listing-description"
                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
              >
                Description
              </label>
              <textarea
                id="listing-description"
                value={generalFields.description || ""}
                onChange={(e) =>
                  setGeneralFields({
                    ...generalFields,
                    description: e.target.value,
                  })
                }
                rows={4}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                placeholder="Product description"
              />
            </div>
            <details>
              <summary>More details</summary> {/* SKU */}
              <div>
                <label
                  htmlFor="listing-sku"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  SKU
                </label>
                <input
                  id="listing-sku"
                  type="text"
                  value={generalFields.sku || ""}
                  onChange={(e) =>
                    setGeneralFields({
                      ...generalFields,
                      sku: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                  placeholder="SKU-001"
                />
              </div>
              {/* Category */}
              <div>
                <label
                  htmlFor="listing-category"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Category
                </label>
                <input
                  id="listing-category"
                  type="text"
                  value={generalFields.category || ""}
                  onChange={(e) =>
                    setGeneralFields({
                      ...generalFields,
                      category: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                  placeholder="e.g., Apparel & Accessories > Clothing"
                />
              </div>
              {/* Weight */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label
                    htmlFor="listing-weight"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    Weight
                  </label>
                  <input
                    id="listing-weight"
                    type="number"
                    value={generalFields.weight ?? ""}
                    onChange={(e) =>
                      setGeneralFields({
                        ...generalFields,
                        weight: e.target.value
                          ? parseFloat(e.target.value)
                          : null,
                      })
                    }
                    min="0"
                    step="0.01"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label
                    htmlFor="listing-weight-unit"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                  >
                    Unit
                  </label>
                  <select
                    id="listing-weight-unit"
                    value={generalFields.weightUnit || "g"}
                    onChange={(e) =>
                      setGeneralFields({
                        ...generalFields,
                        weightUnit: e.target.value as
                          | "g"
                          | "kg"
                          | "lb"
                          | "oz"
                          | null,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                  >
                    <option value="g">g</option>
                    <option value="kg">kg</option>
                    <option value="lb">lb</option>
                    <option value="oz">oz</option>
                  </select>
                </div>
              </div>
              {/* Brand */}
              <div>
                <label
                  htmlFor="listing-brand"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Brand
                </label>
                <input
                  id="listing-brand"
                  type="text"
                  value={generalFields.brand || ""}
                  onChange={(e) =>
                    setGeneralFields({
                      ...generalFields,
                      brand: e.target.value || null,
                    })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                  placeholder="Brand name"
                />
              </div>
              {/* Tags */}
              <div>
                <label
                  htmlFor="listing-tags"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
                >
                  Tags (comma-separated)
                </label>
                <input
                  id="listing-tags"
                  type="text"
                  value={generalFields.tags?.join(", ") || ""}
                  onChange={(e) => handleTagsChange(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
                  placeholder="tag1, tag2, tag3"
                />
              </div>
            </details>
            <h2>Export to</h2>
            <div className="channels">
              {" "}
              {/* Depop */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="depopEnabled"
                      checked={channelConfig.depopEnabled}
                      onChange={(e) =>
                        setChannelConfig({
                          ...channelConfig,
                          depopEnabled: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                    <label
                      htmlFor="depopEnabled"
                      className="ml-2 text-sm font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Depop
                    </label>
                  </div>
                  {channelConfig.depopEnabled && (
                    <button
                      onClick={() => setDepopDrawerOpen(true)}
                      className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                    >
                      Advanced
                    </button>
                  )}
                </div>
              </div>
              {/* Shopify */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="shopifyEnabled"
                      checked={channelConfig.shopifyEnabled}
                      onChange={(e) =>
                        setChannelConfig({
                          ...channelConfig,
                          shopifyEnabled: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-2 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                    <label
                      htmlFor="shopifyEnabled"
                      className="ml-2 text-sm font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Shopify
                    </label>
                  </div>
                  {channelConfig.shopifyEnabled && (
                    <button
                      onClick={() => setShopifyDrawerOpen(true)}
                      className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                    >
                      Advanced
                    </button>
                  )}
                </div>
              </div>
            </div>
            <button
              className="primary"
              disabled={updateProductMutation.isPending}
              onClick={() => handleSave()}
            >
              Save listing
            </button>
          </div>
        </div>
        {/* Drawers */}
        <DepopSettingsDrawer
          isOpen={depopDrawerOpen}
          onClose={() => setDepopDrawerOpen(false)}
          depopEnabled={channelConfig.depopEnabled}
          depopFields={channelConfig.depop}
          generalFields={{
            description: generalFields.description,
            price: generalFields.price,
            colour1: generalFields.colour1,
            colour2: generalFields.colour2,
            brand: generalFields.brand,
          }}
          onChange={handleDepopFieldsChange}
        />

        <ShopifySettingsDrawer
          isOpen={shopifyDrawerOpen}
          onClose={() => setShopifyDrawerOpen(false)}
          shopifyEnabled={channelConfig.shopifyEnabled}
          shopifyFields={channelConfig.shopify}
          generalFields={{
            title: generalFields.title,
            description: generalFields.description,
            price: generalFields.price,
            size: generalFields.size,
            tags: generalFields.tags,
          }}
          onChange={handleShopifyFieldsChange}
        />
      </main>
    </Workspace>
  );
}
