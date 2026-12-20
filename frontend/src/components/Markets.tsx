import { useState } from "react";
import type {
  ChannelConfig,
  Market,
  ProductCore,
  Overrides,
} from "@/lib/types/product";
import {
  names,
  markets,
  values,
  preferences,
  facebookText,
} from "@/lib/markets";
import type { ProductForExport } from "@/lib/types/export";
export function Mark({ market: m }: { market: Market }) {
  return (
    <span className={"mark " + m} aria-hidden>
      {m === "ebay" ? (
        <svg viewBox="0 0 60 32">
          <text y="23" fontSize="30" fontFamily="Arial" letterSpacing="-2.5">
            <tspan fill="#e53238">e</tspan>
            <tspan fill="#0064d2">b</tspan>
            <tspan fill="#e6ad00">a</tspan>
            <tspan fill="#86b817">y</tspan>
          </text>
        </svg>
      ) : m === "facebook" ? (
        <svg viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="16" fill="#0866ff" />
          <path
            fill="white"
            d="M13 32V20H9v-5h4v-3c0-6 3-8 8-8l3 .4v5h-3q-2 0-2 3V15h5l-1 5h-4v12Z"
          />
        </svg>
      ) : m === "shopify" ? (
        <svg viewBox="0 0 32 32">
          <path
            d="M9 12C11 -2 20 0 20 9M13 10Q17 -4 23 9"
            stroke="#75a542"
            strokeWidth="1.6"
            fill="none"
          />
          <path d="M5 9L22 4L28 8L31 29L22 32L1 28Z" fill="#91bf43" />
          <path d="M22 4L28 8L31 29L22 32Z" fill="#659436" />
          <text
            x="7"
            y="26"
            fill="white"
            fontSize="21"
            fontWeight="bold"
            fontStyle="italic"
          >
            S
          </text>
        </svg>
      ) : (
        <svg viewBox="0 0 34 30">
          <path
            fill="#f12912"
            fillRule="evenodd"
            d="M23 1h9v27H12a10 10 0 0 1 0-20h11ZM13 15a3 3 0 0 0 0 6h10v-6Z"
          />
        </svg>
      )}
    </span>
  );
}
export function MarketTags({ config }: { config?: ChannelConfig }) {
  return (
    <div className="marketTags">
      {markets
        .filter((m) => config?.[`${m}Enabled`])
        .map((m) => (
          <span key={m} title={names[m]}>
            <Mark market={m} />
            <span className="sr-only">{names[m]}</span>
          </span>
        ))}
    </div>
  );
}
export function MarketEditor({
  config,
  update,
  product,
  advanced,
}: {
  config: ChannelConfig;
  update: (c: ChannelConfig) => void;
  product: Partial<ProductCore>;
  advanced?: (m: "depop" | "shopify") => void;
}) {
  const [active, open] = useState<Market>();
  return (
    <section className="markets">
      <h2>Export to</h2>
      {markets.map((m) => {
        const key = `${m}Enabled` as const,
          enabled = !!config[key],
          o = config.overrides?.[m] || {},
          v = values(product, config, m);
        const change = (patch: Overrides) =>
          update({
            ...config,
            overrides: { ...config.overrides, [m]: { ...o, ...patch } },
          });
        const ready =
          v.title.trim() &&
          v.price != null &&
          (m !== "depop" || v.description.trim()) &&
          (m !== "ebay" ||
            (/^[1-9]\d*$/.test(v.categoryId) && v.title.length <= 80));
        return (
          <div key={m} className="marketRow">
            <div>
              <label>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => update({ ...config, [key]: !enabled })}
                />
                <Mark market={m} />
                {names[m]}
              </label>
              <button
                type="button"
                aria-label={names[m] + " settings"}
                aria-expanded={active === m}
                onClick={() => open(active === m ? undefined : m)}
              >
                <span className={enabled && ready ? "ready" : ""}>
                  {!enabled ? "Off" : ready ? "● Ready" : "Review"}
                </span>{" "}
                {active === m ? "⌃" : "⌄"}
              </button>
            </div>
            {active === m && (
              <section>
                <p>Blank fields use the shared listing details.</p>
                {m !== "depop" && (
                  <label>
                    Title
                    <input
                      maxLength={m === "ebay" ? 80 : undefined}
                      value={o.title || ""}
                      placeholder={product.title || "Shared title"}
                      onChange={(e) => change({ title: e.target.value })}
                    />
                  </label>
                )}
                <label>
                  Price
                  <input
                    type="number"
                    min="0"
                    step=".01"
                    placeholder={String(product.price ?? "Shared price")}
                    value={o.price ?? ""}
                    onChange={(e) =>
                      change({
                        price: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </label>
                <label>
                  Description
                  <textarea
                    value={o.description || ""}
                    placeholder={product.description || "Shared description"}
                    onChange={(e) => change({ description: e.target.value })}
                  />
                </label>
                {m === "ebay" && (
                  <>
                    <label>
                      eBay category ID
                      <input
                        inputMode="numeric"
                        value={o.categoryId || ""}
                        onChange={(e) => change({ categoryId: e.target.value })}
                      />
                    </label>
                    <label>
                      Format
                      <select
                        value={v.format}
                        onChange={(e) => change({ format: e.target.value })}
                      >
                        <option value="FixedPrice">Buy It Now</option>
                        <option value="Auction">Auction</option>
                      </select>
                    </label>
                  </>
                )}
                {m === "facebook" && (
                  <>
                    <label>
                      Category
                      <input
                        value={o.category || ""}
                        onChange={(e) => change({ category: e.target.value })}
                      />
                    </label>
                    <label>
                      Location
                      <input
                        value={o.location || ""}
                        onChange={(e) => change({ location: e.target.value })}
                      />
                    </label>
                    <label>
                      Delivery
                      <select
                        value={v.delivery}
                        onChange={(e) => change({ delivery: e.target.value })}
                      >
                        <option>Pickup</option>
                        <option>Shipping</option>
                        <option>Pickup or shipping</option>
                      </select>
                    </label>
                  </>
                )}
                {advanced && (m === "shopify" || m === "depop") && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => advanced(m)}
                  >
                    Advanced {names[m]} settings
                  </button>
                )}
                <button
                  className="text-blue-700 text-sm ml-2"
                  type="button"
                  onClick={() =>
                    update({
                      ...config,
                      overrides: { ...config.overrides, [m]: {} },
                    })
                  }
                >
                  Reset overrides
                </button>
              </section>
            )}
          </div>
        );
      })}
    </section>
  );
}
export function LocalMarkets({ item }: { item: ProductForExport }) {
  const [config, update] = useState(item.channels);
  return (
    <>
      <input name="channels" type="hidden" value={JSON.stringify(config)} />
      <MarketEditor config={config} update={update} product={item} />
    </>
  );
}
export function CopyFacebook({ item }: { item: ProductForExport }) {
  const [status, set] = useState("Copy Facebook listing");
  return (
    <button
      type="button"
      className="text-blue-700 text-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(facebookText(item));
          set("Copied");
        } catch {
          set("Use the Facebook CSV instead");
        }
      }}
    >
      {" "}
      {status}
    </button>
  );
}
export function Settings({ owner }: { owner: string }) {
  const [prefs, set] = useState(() => preferences(owner)),
    [message, show] = useState("");
  function save(p: typeof prefs) {
    try {
      localStorage.setItem("snaplyst.prefs." + owner, JSON.stringify(p));
      set(p);
      show("Saved in this browser");
    } catch {
      show("Could not save preferences.");
    }
  }
  return (
    <div className="preferences">
      <div>
        <h2>Default marketplaces</h2>
        <p>Preselect channels for new listings.</p>
        {markets.map((m) => (
          <label key={m}>
            <Mark market={m} />
            {names[m]}
            <input
              type="checkbox"
              checked={!!prefs.channels[`${m}Enabled`]}
              onChange={(e) =>
                save({
                  ...prefs,
                  channels: {
                    ...prefs.channels,
                    [m + "Enabled"]: e.target.checked,
                  },
                })
              }
            />
          </label>
        ))}
        <label>
          Pickup location
          <input
            value={prefs.location}
            placeholder="Suburb or city"
            onChange={(e) => save({ ...prefs, location: e.target.value })}
          />
        </label>
      </div>
      <div>
        <h2>Photo studio</h2>
        <p>Start each import with these edits.</p>
        <label>
          Background
          <select
            value={prefs.background}
            onChange={(e) => save({ ...prefs, background: e.target.value })}
          >
            <option value="original">Original</option>
            <option value="#fff">White</option>
            <option value="#e7e3df">Stone</option>
            <option value="">Transparent</option>
          </select>
        </label>
        <label>
          Apply edits to all photos
          <input
            type="checkbox"
            checked={prefs.together}
            onChange={(e) => save({ ...prefs, together: e.target.checked })}
          />
        </label>
        <h2>Analytics</h2>
        <label>
          Default period
          <select
            value={prefs.days}
            onChange={(e) => save({ ...prefs, days: +e.target.value })}
          >
            {[7, 30, 90].map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
        </label>
        <p role="status">{message}</p>
      </div>
    </div>
  );
}
