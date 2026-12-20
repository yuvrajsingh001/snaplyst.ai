import { supabase } from "./supabaseClient";
import type { Suggestion } from "./suggestions";
export type Plan = { used: number; pro: boolean };
export async function plan(): Promise<Plan> {
  const { data, error } = await supabase.rpc("snaplyst_plan");
  if (error) throw error;
  return data;
}
export async function authorized(
  path: string,
  body: BodyInit,
  signal?: AbortSignal,
) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw Error("Please sign in again.");
  return fetch(path, {
    method: "POST",
    headers: { Authorization: "Bearer " + session.access_token },
    body,
    signal,
  });
}
export async function suggest(
  file: File,
  signal: AbortSignal,
): Promise<Suggestion> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 960 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.8),
  );
  if (!blob) throw Error("Invalid image");
  const r = await authorized("/api/suggest", blob, signal);
  if (!r.ok) throw Error("Could not suggest details");
  return r.json();
}
