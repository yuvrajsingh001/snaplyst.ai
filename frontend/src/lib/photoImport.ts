import type { Suggestion } from "./suggestions";
export type Batch = {
  path: string;
  title: string;
  photos: File[];
  suggestion?: Suggestion;
  originalTitle?: string;
  research?: Promise<Suggestion | null>;
  aiStatus?: string;
};

export function planImport(files: File[]): Batch[] {
  const batches = new Map<string, Batch>();
  for (const file of files) {
    if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type) || !file.size)
      continue;
    const parts = (file.webkitRelativePath || file.name).split("/");
    if (parts.some((part) => part.startsWith("."))) continue;
    parts.pop();
    const path = parts.join("/");
    const title = parts.at(-1) || file.name.replace(/\.[^.]+$/, "");
    const batch = batches.get(path) ?? { path, title, photos: [] as File[] };
    batch.photos.push(file);
    batches.set(path, batch);
  }
  return Array.from(batches.values());
}
