import Link from "next/link";
import { useState } from "react";
const icons = {
  Home: "M3 10 12 2 21 10V21H15V14H9V21H3Z",
  "Photo studio":
    "M2 7H7L9 4H15L17 7H22V21H2Z M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13",
  Listings: "M3 3H13L22 12L12 22L3 13Z M8 8h.5",
  Exports: "M12 16V2M6 8L12 2L18 8M3 13V21H21V13",
  Analytics: "M4 21V14M10 21V6M16 21V10M22 21V2",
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
  return (
    <div className="shell">
      <aside>
        <div className="brand">Snaplyst</div>
        <button
          className="menu"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          Menu ☰
        </button>
        <nav className={open ? "opened" : ""}>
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
  studio = false,
  local = false,
}: {
  choose: () => void;
  folder: () => void;
  drop: (files: File[]) => void;
  studio?: boolean;
  local?: boolean;
}) {
  return (
    <section className="start">
      <h1>{studio ? "Photo studio" : "Create your first listing"}</h1>
      <p>
        {local
          ? "Edit photos in this browser. CSVs need public photo URLs."
          : "Upload your photos once and prepare listings for Depop and Shopify."}
      </p>
      <div
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          drop(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="prints" />
        <h2>Drop your photos here</h2>
        <button className="primary" onClick={choose}>
          <Icon name="Exports" />
          Choose photos
        </button>
        <button className="text-sm mt-3 text-blue-700" onClick={folder}>
          Choose a folder for multiple products
        </button>
      </div>
      <div className="guide">
        {(
          [
            [
              "Photo studio",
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
              "Download CSVs for Depop and Shopify.",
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
    </section>
  );
}
