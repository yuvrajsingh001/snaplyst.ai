import { Mark } from "./Markets";
import { markets, names } from "@/lib/markets";
import Link from "next/link";
import { useId, useState } from "react";
const icons = {
  Home: "M3 10 12 2 21 10V21H15V14H9V21H3Z",
  Listings: "M3 3H13L22 12L12 22L3 13Z M8 8h.5",
  Exports: "M12 16V2M6 8L12 2L18 8M3 13V21H21V13",
  Analytics: "M4 21V14M10 21V6M16 21V10M22 21V2",
  Pro: "M2 6l5 5 5-8 5 8 5-5-3 12H5ZM5 21H19",
  Settings:
    "M3 7H8M12 7H21M3 17H14M18 17H21M12 7A2 2 0 1 1 8 7A2 2 0 1 1 12 7M18 17A2 2 0 1 1 14 17A2 2 0 1 1 18 17",
};
export type View = keyof typeof icons;
export function Icon({ name }: { name: View }) {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      <path d={icons[name]} />
    </svg>
  );
}
export default function Workspace({
  view,
  go,
  account,
  children,
  locked,
}: {
  view: View;
  go?: (v: View) => void;
  account: string;
  children: React.ReactNode;
  locked?: boolean;
}) {
  const [open, toggle] = useState(false);
  const navId = useId();
  return (
    <div className="shell">
      <aside>
        <div className="brand">Snaplyst</div>
        <button
          className="menu"
          aria-expanded={open}
          aria-controls={navId}
          onClick={() => toggle(!open)}
        >
          Menu <span aria-hidden="true">☰</span>
        </button>
        <nav id={navId} aria-label="Workspace" className={open ? "opened" : ""}>
          {(Object.keys(icons) as View[]).map((name) => {
            const content = (
              <>
                <Icon name={name} />
                {name}
              </>
            );
            return go ? (
              <button
                disabled={locked}
                key={name}
                aria-current={view === name ? "page" : undefined}
                onClick={() => {
                  go(name);
                  toggle(false);
                }}
              >
                {content}
              </button>
            ) : (
              <Link
                key={name}
                aria-current={view === name ? "page" : undefined}
                href={"/profile?view=" + encodeURIComponent(name)}
              >
                {content}
              </Link>
            );
          })}
          <div className="identity">
            <b>{account[0]?.toUpperCase()}</b>
            <span className="truncate">{account}</span>
          </div>
        </nav>
      </aside>
      <div className="surface">{children}</div>
    </div>
  );
}
export function Start({
  choose,
  folder,
  drop,

  local = false,
}: {
  choose: () => void;
  folder: () => void;
  drop: (files: File[]) => void;

  local?: boolean;
}) {
  return (
    <section className="start">
      <h1>Create a listing</h1>
      <p>
        {local
          ? "Try the workspace in this tab. Listings clear on reload."
          : "Upload once and customize each marketplace listing."}
      </p>
      <div
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          drop(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="emptyUpload">
          <Icon name="Exports" />
        </div>
        <h2>Drop your photos here</h2>
        <button className="primary" onClick={choose}>
          <Icon name="Exports" />
          Choose photos
        </button>
        <button className="folder-action" onClick={folder}>
          Import folders for multiple listings
        </button>
      </div>
      <div className="guide">
        {(
          [
            [
              "Listings",
              "Group photos",
              "Select one item at a time or use a folder per item.",
            ],
            [
              "Settings",
              "Edit together",
              "Apply the same edits to all photos in a group.",
            ],
            [
              "Exports",
              "Export listings",
              "Prepare Depop, Shopify, eBay and Facebook listings.",
            ],
          ] as const
        ).map(([icon, title, body], i) => (
          <div key={title}>
            <Icon name={icon} />
            <div>
              <h3>
                {i + 1}. {title}
              </h3>
              {body}
            </div>
          </div>
        ))}
      </div>
      <div className="supported">
        {markets.map((m) => (
          <span key={m}>
            <Mark market={m} />
            {names[m]}
          </span>
        ))}
      </div>
    </section>
  );
}
export function Recent({
  items,
  open,
}: {
  items: { title: string; image: React.ReactNode; price?: number | null }[];
  open: (index: number) => void;
}) {
  if (!items.length) return null;
  return (
    <section className="recent">
      <h2>Recent listings</h2>
      <div>
        {items.map((item, index) => (
          <button key={index} onClick={() => open(index)}>
            {item.image}
            <div>
              <strong>{item.title}</strong>
              <small>
                {item.price == null
                  ? "Add price"
                  : "$" + Number(item.price).toFixed(2)}
              </small>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
