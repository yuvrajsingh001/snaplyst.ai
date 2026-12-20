import { useState } from "react";
type Sale = {
  id: string;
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
  items: { title: string; image?: string }[];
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
  const [days, range] = useState(30),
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
  const recent = sales
    .filter((s) => dates.includes(s.date))
    .sort((a, b) => b.date.localeCompare(a.date));
  const sum = (rows: Sale[]) => rows.reduce((n, s) => n + s.amount, 0);
  const total = sum(recent),
    values = dates.map((date) => sum(recent.filter((s) => s.date === date)));
  const max = Math.max(...values, 1);
  const path = values
    .map(
      (v, i) =>
        (i ? "L" : "M") +
        (i * 600) / (days - 1) +
        " " +
        (196 - (v * 190) / max),
    )
    .join(" ");
  return (
    <section className="stats">
      <div className="bar">
        <h1>Analytics</h1>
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
      <p>Record sales manually. Entries are saved in this browser.</p>
      {!!recent.length && (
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
              <small>{money(max)}</small>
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
              <div className="flex justify-between text-sm">
                {dates.map(
                  (d, i) =>
                    i % Math.ceil(days / 4) === 0 && (
                      <span key={d}>{d.slice(5)}</span>
                    ),
                )}
              </div>
            </div>
            <div>
              <h2>Sales by channel</h2>
              {["Depop", "Shopify"].map((c) => {
                const n = sum(recent.filter((s) => s.channel === c)),
                  percent = Math.round((n / (total || 1)) * 100);
                return (
                  <div key={c} className="my-7">
                    <div className="flex justify-between">
                      <strong>{c}</strong>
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
        <button className="primary" onClick={() => open(!adding)}>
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
                title: String(f.get("title")),
                channel: String(f.get("channel")),
                amount: Number(f.get("price")),
                date: String(f.get("date")),
              },
              ...sales,
            ]);
          }}
        >
          <input
            required
            name="title"
            aria-label="Item"
            placeholder="Item"
            list="products"
          />
          <datalist id="products">
            {items.map((item, i) => (
              <option key={i}>{item.title}</option>
            ))}
          </datalist>
          <select name="channel" aria-label="Channel">
            <option>Depop</option>
            <option>Shopify</option>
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
      {!recent.length && (
        <p>
          {sales.length
            ? "No sales recorded in this period."
            : "Record your first sale to see totals by channel."}
        </p>
      )}
      {recent.map((s) => {
        const image = items.find((item) => item.title === s.title)?.image;
        return (
          <div key={s.id} className="sale">
            <strong>
              {image && <img src={image} width="58" alt="" />}
              {s.title}
            </strong>
            <span>{s.channel}</span>
            <span>{s.date}</span>
            <b>{money(s.amount)}</b>
            <button
              aria-label={"Remove sale " + s.title}
              onClick={() => {
                if (confirm("Remove this sale?"))
                  save(sales.filter((x) => x.id !== s.id));
              }}
            >
              ×
            </button>
          </div>
        );
      })}
    </section>
  );
}
