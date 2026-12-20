import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { downloadCsv, exportDepopCsv, exportShopifyCsv } from "@/lib/export";
import ProductSelectionModal from "./ProductSelectionModal";

vi.mock("@/lib/supabaseClient", () => ({
  supabase: {
    storage: {
      from: () => ({
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://cdn.example/${path}` },
        }),
      }),
    },
  },
}));

vi.mock("@/lib/export", () => ({
  exportDepopCsv: vi.fn(async () => "depop-csv"),
  exportShopifyCsv: vi.fn(async () => "shopify-csv"),
  downloadCsv: vi.fn(),
}));

const products = [
  {
    product: {
      id: "p1",
      title: "Vintage Jacket",
      description: "Wool",
      price: 45,
      metadata: {
        channels: { depopEnabled: true, shopifyEnabled: false },
      },
    },
    images: [
      { id: "img-1", storage_path: "user/jacket.jpg", filename: "jacket.jpg" },
      {
        id: "img-2",
        storage_path: "user/jacket-2.jpg",
        filename: "jacket-2.jpg",
      },
    ],
  },
  {
    product: {
      id: "p2",
      title: "Shopify Tee",
      description: "Cotton",
      price: 20,
      metadata: {
        channels: { depopEnabled: false, shopifyEnabled: true },
      },
    },
    images: [{ id: "img-3", storage_path: "user/tee.jpg" }],
  },
];

describe("ProductSelectionModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperties(HTMLDialogElement.prototype, {
      showModal: {
        configurable: true,
        value(this: HTMLDialogElement) {
          this.setAttribute("open", "");
        },
      },
      close: {
        configurable: true,
        value(this: HTMLDialogElement) {
          this.removeAttribute("open");
        },
      },
    });
  });

  it("opens an accessible dialog scoped to the listing that launched it", () => {
    render(
      <ProductSelectionModal
        listingId="p1"
        onDownload={vi.fn()}
        onClose={vi.fn()}
        platform="depop"
        products={products}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Depop CSV" })).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Vintage Jacket" }),
    ).toBeChecked();
    expect(
      screen.queryByRole("button", { name: "Select all" }),
    ).not.toBeInTheDocument();
  });

  it("lists channel-enabled products and waits for explicit selection", async () => {
    render(
      <ProductSelectionModal
        onDownload={vi.fn()}
        onClose={vi.fn()}
        platform="depop"
        products={products}
      />,
    );

    expect(await screen.findByText("Vintage Jacket")).toBeInTheDocument();
    expect(screen.queryByText("Shopify Tee")).not.toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Vintage Jacket" }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("button", { name: "Download CSV (0)" }),
    ).toBeDisabled();
  });

  it("shows the Shopify product when that platform is selected", async () => {
    render(
      <ProductSelectionModal
        onDownload={vi.fn()}
        onClose={vi.fn()}
        platform="shopify"
        products={products}
      />,
    );

    expect(await screen.findByText("Shopify Tee")).toBeInTheDocument();
    expect(screen.queryByText("Vintage Jacket")).not.toBeInTheDocument();
  });

  it("explains when nothing is configured for the channel", async () => {
    render(
      <ProductSelectionModal
        onDownload={vi.fn()}
        onClose={vi.fn()}
        platform="depop"
        products={[products[1]]}
      />,
    );

    expect(
      await screen.findByText(
        /in a listing.*export settings to include it here/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download CSV (0)" }),
    ).toBeDisabled();
  });

  it("deselects products and disables export until one is chosen again", async () => {
    const user = userEvent.setup();
    render(
      <ProductSelectionModal
        onDownload={vi.fn()}
        onClose={vi.fn()}
        platform="depop"
        products={products}
      />,
    );

    await screen.findByText("Vintage Jacket");
    await user.click(screen.getByRole("button", { name: "Select all" }));
    await user.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(
      screen.getByRole("button", { name: "Download CSV (0)" }),
    ).toBeDisabled();

    await user.click(screen.getByText("Vintage Jacket"));
    expect(
      screen.getByRole("button", { name: "Download CSV (1)" }),
    ).toBeEnabled();
  });

  it("downloads the Depop CSV for the selected products and closes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <ProductSelectionModal
        onDownload={vi.fn()}
        onClose={onClose}
        platform="depop"
        products={products}
      />,
    );

    await user.click(screen.getByRole("checkbox"));
    await user.click(
      await screen.findByRole("button", { name: "Download CSV (1)" }),
    );

    expect(exportDepopCsv).toHaveBeenCalledTimes(1);
    const exported = vi.mocked(exportDepopCsv).mock.calls[0][0];
    expect(exported).toHaveLength(1);
    expect(exported[0].id).toBe("p1");
    expect(exported[0].images[0].publicUrl).toBe(
      "https://cdn.example/user/jacket.jpg",
    );
    expect(downloadCsv).toHaveBeenCalledWith(
      "depop-csv",
      expect.stringMatching(/^depop-export-\d{4}-\d{2}-\d{2}\.csv$/),
    );
    expect(exportShopifyCsv).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps the modal open and displays an inline error when export fails", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.mocked(exportShopifyCsv).mockRejectedValueOnce(
      new Error("template missing"),
    );

    render(
      <ProductSelectionModal
        onDownload={vi.fn()}
        onClose={onClose}
        platform="shopify"
        products={products}
      />,
    );

    await user.click(screen.getByRole("checkbox"));
    await user.click(
      await screen.findByRole("button", { name: "Download CSV (1)" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "template missing",
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Download CSV (1)" }),
    ).toBeEnabled();
  });
});
