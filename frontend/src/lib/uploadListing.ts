import { supabase } from "./supabaseClient";
import { uploadToSupabaseStorage } from "./api";
import { newChannels } from "./markets";
import type { Batch } from "./photoImport";

export async function uploadListing(
  owner: string,
  batch: Batch,
  progress: (done: number) => void,
) {
  const photos = batch.photos.map((file) => ({
    path: owner + "/" + crypto.randomUUID() + "." + file.type.split("/")[1],
    filename: file.name,
  }));
  const uploaded: string[] = [];
  try {
    // Keep memory and bandwidth bounded. Wait for in-flight uploads before cleanup.
    for (let i = 0; i < photos.length; i += 4) {
      const results = await Promise.allSettled(
        photos.slice(i, i + 4).map(async ({ path }, j) => {
          await uploadToSupabaseStorage(batch.photos[i + j], path);
          uploaded.push(path);
          progress(uploaded.length);
        }),
      );
      const failure = results.find((r) => r.status === "rejected");
      if (failure?.status === "rejected") throw failure.reason;
    }
    const { data, error } = await supabase.rpc("snaplyst_create_listing", {
      listing_title: batch.title,
      listing_description: batch.suggestion?.description || null,
      listing_price: batch.suggestion?.price ?? null,
      listing_metadata: {
        channels: newChannels(owner),
        sources: batch.suggestion?.sources || [],
      },
      photos,
    });
    if (error) throw new Error(error.message);
    return data as {
      product: { id: string; title: string; owner_id: string };
      images: { id: string; storage_path: string; filename: string }[];
    };
  } catch (error) {
    if (uploaded.length)
      await supabase.storage.from("product-images").remove(uploaded);
    throw error;
  }
}
