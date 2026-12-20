import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, act } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useUpdateProductWithChannels } from "./useProductMutations";
vi.mock("../api", () => ({
  updateProductWithChannels: async (id: string, updates: object) => ({
    id,
    owner_id: "seller",
    ...updates,
  }),
}));
it("makes saved fields available to immediate CSV export without losing photos", async () => {
  const client = new QueryClient();
  const key = ["catalog", "seller"];
  const images = [{ id: "photo", storage_path: "seller/photo.png" }];
  const other = { product: { id: "other" }, images: [] };
  client.setQueryData(key, [
    { product: { id: "item", title: "QA0" }, images },
    other,
  ]);
  const { result, unmount } = renderHook(useUpdateProductWithChannels, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  const updates = {
    title: "QA jacket",
    description: "QA jacket, vintage",
    price: 120.5,
    size: "M",
  };
  await act(async () => {
    await result.current.mutateAsync({ productId: "item", updates });
  });
  expect(client.getQueryData(key)).toEqual([
    { product: { id: "item", owner_id: "seller", ...updates }, images },
    other,
  ]);
  unmount();
  client.clear();
});
