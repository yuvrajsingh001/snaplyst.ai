import { afterEach, expect, it, vi } from "vitest";
import { identify, suggestion } from "./suggestions";
afterEach(() => vi.unstubAllGlobals());
const result = (match: boolean) => ({
  content: {
    parts: [
      {
        text: JSON.stringify({
          match,
          title: "Red jacket",
          description: "Two stripes",
          price: 125,
        }),
      },
    ],
  },
  groundingMetadata: {
    groundingChunks: [
      { web: { title: "Sale", uri: "https://example.com/sale" } },
    ],
  },
});
it("offers an AUD price only for grounded matches", () => {
  expect(suggestion(result(true), true).price).toBe(125);
  expect(suggestion(result(false), true).price).toBeNull();
  expect(suggestion({ content: result(true).content }, true).price).toBeNull();
});
it("falls back to image naming when the search fails", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ candidates: [result(false)] }),
    });
  vi.stubGlobal("fetch", request);
  expect(await identify("image", "test")).toMatchObject({
    title: "Red jacket",
    price: null,
    sources: [],
  });
  expect(request.mock.calls[0][1].body).toContain("google_search");
  expect(request.mock.calls[1][1].body).not.toContain("google_search");
});
