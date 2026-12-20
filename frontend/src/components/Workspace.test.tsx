import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { vi, beforeEach, afterEach, expect, it } from "vitest";
import Demo from "@/app/demo/page";
beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k),
    setItem: (k: string, v: string) => storage.set(k, v),
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("keeps manual local entry and opens exports with the saved product", () => {
  render(<Demo />);
  fireEvent.click(screen.getByText("Create a listing without photos"));
  for (const [name, value] of [
    ["Title", "Vintage coat"],
    ["Description", "Wool"],
    ["Price", "150"],
  ])
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  fireEvent.click(screen.getByText("Export CSVs"));
  expect(screen.getByRole("heading", { name: "Exports" })).toBeInTheDocument();
  expect(screen.getByText("Vintage coat")).toBeInTheDocument();
  expect(screen.getByText("Depop CSV")).toBeEnabled();
});
it("computes sales from recorded orders and keeps them across views", () => {
  render(<Demo />);
  fireEvent.click(screen.getByText("Analytics"));
  fireEvent.click(screen.getByText("Record sale"));
  fireEvent.change(screen.getByLabelText("Item"), {
    target: { value: "Wool scarf" },
  });
  fireEvent.change(screen.getByLabelText("Sale price"), {
    target: { value: "25" },
  });
  fireEvent.click(screen.getByText("Save sale"));
  fireEvent.click(screen.getByText("Home"));
  fireEvent.click(screen.getByText("Analytics"));
  expect(screen.getByText("Wool scarf")).toBeInTheDocument();
  expect(screen.getAllByText("$25").length).toBeGreaterThan(2);
});
it("saves a draft without a price and keeps export scoped to the opened listing", () => {
  render(<Demo />);
  fireEvent.click(screen.getByText("Create a listing without photos"));
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Wool coat" },
  });
  fireEvent.click(screen.getAllByRole("button", { name: "Save listing" })[0]);
  expect(screen.getByText("Add price")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /New listing/ }));
  fireEvent.click(screen.getByText("Create a listing without photos"));
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Linen shirt" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Export CSVs" }));
  expect(screen.getByText("Linen shirt")).toBeInTheDocument();
  expect(screen.queryByText("Wool coat")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "All listings" }));
  expect(screen.getByText("Wool coat")).toBeInTheDocument();
});

it("applies channel defaults to new drafts and uses the saved channel price for sales", () => {
  render(<Demo />);
  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  click("Settings");
  fireEvent.click(screen.getByRole("checkbox", { name: "eBay" }));
  click("Home");
  click("Create a listing without photos");
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Test jacket" },
  });
  fireEvent.change(screen.getByLabelText("Price"), { target: { value: "50" } });
  expect(screen.getByRole("checkbox", { name: "eBay" })).toBeChecked();
  click("eBay settings");
  fireEvent.change(screen.getAllByLabelText("Price")[1], {
    target: { value: "77" },
  });
  fireEvent.change(screen.getByLabelText("eBay category ID"), {
    target: { value: "12345" },
  });
  click("Export CSVs");
  click("Analytics");
  click("Record sale");
  const listing = screen.getByLabelText("Listing") as HTMLSelectElement;
  fireEvent.change(listing, { target: { value: listing.options[1].value } });
  fireEvent.change(screen.getByLabelText("Channel"), {
    target: { value: "eBay" },
  });
  expect(screen.getByLabelText("Sale price")).toHaveValue(77);
  fireEvent.change(screen.getByLabelText("Channel"), {
    target: { value: "Shopify" },
  });
  expect(screen.getByLabelText("Sale price")).toHaveValue(50);
});

it("starts empty with one entry to the editor and a separate Pro tab", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ json: async () => ({ billing: false, ai: false }) })),
  );
  render(<Demo />);
  expect(
    screen.queryByRole("button", { name: "Photo studio" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Pro" }));
  expect(await screen.findByText(/A\$29/)).toBeInTheDocument();
  expect(
    await screen.findByText(/Checkout isn’t connected/),
  ).toBeInTheDocument();
});
