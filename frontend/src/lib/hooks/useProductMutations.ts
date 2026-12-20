import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateProductWithChannels } from "../api";
import type { ProductCore, ChannelConfig } from "../types/product";

/**
 * Hook for updating a product with channel configuration
 */
export function useUpdateProductWithChannels() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      updates,
    }: {
      productId: string | number;
      updates: Partial<
        ProductCore & { channels: ChannelConfig; currency?: string }
      >;
    }) => updateProductWithChannels(productId, updates),
    onSuccess: async (data, variables) => {
      // Export can open immediately after Save. Replace the draft in the
      // catalog before navigating, preserving its uploaded image references.
      const key = ["catalog", data.owner_id];
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<
        Awaited<ReturnType<typeof import("../api").getProductsForExport>>
      >(key, (rows) =>
        rows?.map((row) =>
          row.product.id === data.id ? { ...row, product: data } : row,
        ),
      );
      queryClient.setQueryData(["product", variables.productId], data);
      await Promise.all(
        [
          key,
          ["stack", variables.productId],
          ["stacks", data.owner_id],
          ["stacksWithHeaders", data.owner_id],
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
}
