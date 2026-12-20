import {
  names,
  markets,
  preferences,
  values as marketValues,
} from "@/lib/markets";
import { Mark } from "./Markets";
import type { ChannelConfig, Market } from "@/lib/types/product";
import { Thumb } from "./Studio";
import { useState } from "react";
type Sale = {
  id: string;
  itemId?: string;
  title: string;
  channel: string;
  amount: number;
  date: string;
};
function day(d: Date) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
const money = (n: number) =>
  "$" + n.toLocaleString("en", { maximumFractionDigits: 2 });
export default function Analytics({
  owner,
  items,
}: {
  owner: string;
  items: {
    id: string;
    title: string;
    image?: string;
    photos?: File[];
    price?: number | null;
    channels?: ChannelConfig;
  }[];
}) {
  const key = "snaplyst.sales." + owner;
  const [sales, set] = useState<Sale[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
      return [];
    }
  });
  const [sample, preview] = useState(false),
    [chosen, choose] = useState(""),
    [market, change] = useState<Market>("depop"),
    [filter, filterBy] = useState(""),
    [days, range] = useState(() => preferences(owner).days),
    [adding, open] = useState(false),
    [error, warn] = useState("");
  function save(next: Sale[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      open(false);
      warn("");
    } catch {
      warn("Could not save sales in this browser.");
    }
  }
  const dates = Array.from({ length: days }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - days + 1 + i);
    return day(d);
  });
  const example = dates.flatMap((date, i) =>
    Array.from({ length: 2 }, (_, j) => ({
      id: date + j,
      title: ["Leather racing jacket", "Straight jeans", "Shoulder bag"][
        (i + j) % 3
      ],
      date,
      channel: names[markets[(i + j) % 4]],
      amount: Math.round(
        45 + (85 * i) / days + 13 * Math.sin(i * 1.4) + 22 * Math.cos(i * 0.89),
      ),
    })),
  );
  const recent: Sale[] = (sample ? example : sales)
    .filter((s) => !filter || s.channel === filter)
    .filter((s) => dates.includes(s.date))
    .sort((a, b) => b.date.localeCompare(a.date));
  const sum = (rows: Sale[]) => rows.reduce((n, s) => n + s.amount, 0);
  const total = sum(recent),
    values = dates.map((date) => sum(recent.filter((s) => s.date === date)));
  const max = Math.max(100, Math.ceil(Math.max(...values) / 100) * 100);
  const dx = 600 / (days - 1);
  const path = values
    .map((v, i) => {
      const y = 196 - (v * 190) / max;
      if (!i) return "M0 " + y;
      const x = (i - 0.5) * dx;
      return (
        "C" + [x, 196 - (values[i - 1] * 190) / max, x, y, i * dx, y].join(" ")
      );
    })
    .join(" ");
  const current = items.find((i) => String(i.id) === chosen);
  const price = current?.channels
    ? marketValues(current, current.channels, market).price
    : current?.price;
  return (
    <section className="stats">
      <div className="bar">
        <h1>Analytics</h1>
        <button
          className="secondary"
          onClick={() => {
            preview(!sample);
            open(false);
          }}
        >
          {sample ? "Show my sales" : "Preview sample data"}
        </button>
        <select
          aria-label="Filter by channel"
          value={filter}
          onChange={(e) => filterBy(e.target.value)}
        >
          <option value="">All channels</option>
          {markets.map((m) => (
            <option key={m}>{names[m]}</option>
          ))}
        </select>
        <select
          aria-label="Period"
          value={days}
          onChange={(e) => range(+e.target.value)}
        >
          {[7, 30, 90].map((d) => (
            <option key={d} value={d}>
              Last {d} days
            </option>
          ))}
        </select>
      </div>
      {sample && (
        <p className="sampleNote">
          Sample sales · These examples are separate from your records.
        </p>
      )}
      {(sample || !!recent.length) && (
        <>
          <div className="metrics">
            <div>
              Sales<b>{money(total)}</b>
            </div>
            <div>
              Items sold<b>{recent.length}</b>
            </div>
            <div>
              Average sale<b>{money(total / (recent.length || 1))}</b>
            </div>
          </div>
          <div className="charts">
            <div>
              <h2>Sales over time</h2>
              <div className="plot">
                <div>
                  {[4, 3, 2, 1, 0].map((n) => (
                    <small key={n}>{money((max * n) / 4)}</small>
                  ))}
                </div>
                <svg
                  viewBox="0 0 600 200"
                  className="w-full"
                  role="img"
                  aria-label="Daily sales"
                >
                  <defs>
                    <linearGradient id="fill" x2="0" y2="1">
                      <stop stopColor="#c9dcff" />
                      <stop offset="1" stopColor="#f6faff" />
                    </linearGradient>
                  </defs>
                  {[6, 54, 102, 150, 196].map((y) => (
                    <path key={y} d={"M0 " + y + "h600"} stroke="#ddd" />
                  ))}
                  <path d={path + "V200H0Z"} fill="url(#fill)" />
                  <path d={path} stroke="#074cff" strokeWidth="3" fill="none" />
                </svg>
              </div>
              <div className="axis flex justify-between text-sm">
                {dates.map(
                  (d, i) =>
                    [0, 1, 2, 3, 4]
                      .map((t) => Math.round(((days - 1) * t) / 4))
                      .includes(i) && (
                      <span key={d}>
                        {new Date(d + "T12:00:00").toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    ),
                )}
              </div>
            </div>
            <div>
              <h2>Sales by channel</h2>
              {markets.map((m) => {
                const c = names[m];
                const n = sum(recent.filter((s) => s.channel === c)),
                  percent = Math.round((n / (total || 1)) * 100);
                return (
                  <div key={c} className="channelBar">
                    <div className="flex justify-between">
                      <strong className="channelName">
                        <Mark market={m} />
                        {c}
                      </strong>
                      {percent}% <b>{money(n)}</b>
                    </div>
                    <div className="bg-blue-100 rounded mt-2">
                      <div
                        className="bg-blue-600 h-3 rounded"
                        style={{ width: percent + "%" }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
      <div className="bar">
        <h2>Recent sales</h2>
        <button
          className="primary"
          onClick={() => {
            preview(false);
            filterBy("");
            open(!adding);
            choose("");
            change("depop");
          }}
        >
          {adding ? "Cancel" : "Record sale"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {adding && (
        <form
          className="flex gap-3 flex-wrap py-4"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save([
              {
                id: crypto.randomUUID(),
                itemId: current ? String(current.id) : undefined,
                title: current?.title || String(f.get("title")),
                channel: String(f.get("channel")),
                amount: Number(f.get("price")),
                date: String(f.get("date")),
              },
              ...sales,
            ]);
          }}
        >
          {items.length > 0 && (
            <select
              aria-label="Listing"
              value={chosen}
              onChange={(e) => {
                choose(e.target.value);
                const target = items.find(
                  (i) => String(i.id) === e.target.value,
                );
                change(
                  markets.find(
                    (m) =>
                      target?.channels?.[
                        (m + "Enabled") as keyof ChannelConfig
                      ],
                  ) || "depop",
                );
              }}
            >
              <option value="">Other item</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
            </select>
          )}
          {!current && (
            <input required name="title" aria-label="Item" placeholder="Item" />
          )}
          <select
            name="channel"
            aria-label="Channel"
            value={names[market]}
            onChange={(e) =>
              change(
                markets.find((m) => names[m] === e.target.value) || "depop",
              )
            }
          >
            {markets.map((m) => (
              <option key={m}>{names[m]}</option>
            ))}
          </select>
          <input
            type="date"
            required
            name="date"
            aria-label="Sale date"
            defaultValue={day(new Date())}
            max={day(new Date())}
          />
          <input
            type="number"
            key={chosen + market}
            defaultValue={price ?? ""}
            required
            min=".01"
            step=".01"
            aria-label="Sale price"
            placeholder="Sale price"
            name="price"
          />
          <button className="primary">Save sale</button>
        </form>
      )}
      {!sample && <p>Recorded manually · Saved in this browser</p>}
      <div className="sale saleHeader">
        <span>Item</span>
        <span>Channel</span>
        <span>Date</span>
        <span>Sale price</span>
      </div>
      {!recent.length && (
        <p>
          {sales.length
            ? "No sales recorded in this period."
            : "Record your first sale to see totals by channel."}
        </p>
      )}
      {recent.map((s) => {
        const matched = sample
          ? undefined
          : items.find((item) =>
              s.itemId ? String(item.id) === s.itemId : item.title === s.title,
            );
        const image = matched?.image;
        const channel = markets.find((m) => names[m] === s.channel);
        return (
          <div key={s.id} className="sale">
            <strong>
              {sample ? (
                <span
                  className={
                    "exampleItem item" +
                    [
                      "Leather racing jacket",
                      "Straight jeans",
                      "Shoulder bag",
                    ].indexOf(s.title)
                  }
                />
              ) : matched?.photos?.[0] ? (
                <Thumb file={matched.photos[0]} />
              ) : (
                image && <img src={image} width="58" alt="" />
              )}
              {s.title}
            </strong>
            <span className="channelName">
              {channel && <Mark market={channel} />}
              {s.channel}
            </span>
            <span>
              {new Date(s.date + "T12:00:00").toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
                day: "numeric",
              })}
            </span>
            <b>{money(s.amount)}</b>
            {!sample && (
              <button
                aria-label={"Remove sale " + s.title}
                onClick={() => {
                  if (confirm("Remove this sale?"))
                    save(sales.filter((x) => x.id !== s.id));
                }}
              >
                ×
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
