import { useRef, useEffect, useState } from "react";
import { planImport, type Batch } from "@/lib/photoImport";
import { preferences } from "@/lib/markets";
import { suggest } from "@/lib/plan";
import { Start } from "./Workspace";
const defaults = {
  exposure: 0,
  contrast: 0,
  remove: false,
  color: "",
  angle: 0,
  saturation: 0,
  square: false,
};
type Edit = typeof defaults;
// Flood-fill similar pixels connected to the corners, preserving enclosed details.
function clearEdges(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const pixels = ctx.getImageData(0, 0, w, h),
    d = pixels.data;
  const stack = new Uint32Array(w * h);
  for (const corner of [0, w - 1, w * h - w, w * h - 1]) {
    const [r, g, b] = d.slice(corner * 4, corner * 4 + 3);
    let count = 0;
    function visit(i: number) {
      const k = i * 4;
      if (
        !d[k + 3] ||
        Math.abs(d[k] - r) + Math.abs(d[k + 1] - g) + Math.abs(d[k + 2] - b) >
          90
      )
        return;
      d[k + 3] = 0;
      stack[count++] = i;
    }
    visit(corner);
    while (count) {
      const i = stack[--count];
      if (i % w) visit(i - 1);
      if (i % w < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < w * (h - 1)) visit(i + w);
    }
  }
  ctx.putImageData(pixels, 0, 0);
}
function draw(
  canvas: HTMLCanvasElement,
  image: ImageBitmap,
  edit: Edit,
  limit: number,
) {
  const scale = Math.min(1, limit / Math.max(image.width, image.height));
  const w = Math.max(1, Math.round(image.width * scale)),
    h = Math.max(1, Math.round(image.height * scale));
  canvas.width = edit.square ? Math.min(w, h) : edit.angle % 180 ? h : w;
  canvas.height = edit.square ? Math.min(w, h) : edit.angle % 180 ? w : h;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((edit.angle * Math.PI) / 180);
  ctx.filter =
    "brightness(" +
    (100 + edit.exposure) +
    "%) contrast(" +
    (100 + edit.contrast) +
    "%) saturate(" +
    (100 + edit.saturation) +
    "%)";
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  ctx.restore();
  if (edit.remove) clearEdges(ctx, canvas.width, canvas.height);
  if (edit.color) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = edit.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}
async function render(file: File, edit?: Edit) {
  if (
    !edit ||
    Object.keys(defaults).every(
      (k) => edit[k as keyof Edit] === defaults[k as keyof Edit],
    )
  )
    return file;
  const image = await createImageBitmap(file),
    canvas = document.createElement("canvas");
  try {
    draw(canvas, image, edit, 4096);
  } finally {
    image.close();
  }
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob((blob) =>
      blob
        ? resolve(
            new File([blob], file.name.replace(/\.[^.]+$/, "") + ".png", {
              type: "image/png",
            }),
          )
        : reject(Error("Image encoding failed")),
    ),
  );
}
export function Thumb({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    ref.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={ref} alt={file.name} />;
}
function Editor({
  batch,
  finish,
  cancel,
  step,
  notice,
  owner,
  autoSuggest,
}: {
  autoSuggest: boolean;
  owner: string;
  batch: Batch;
  finish: (batch: Batch) => void;
  cancel: () => void;
  step?: string;
  notice: string;
}) {
  const [prefs] = useState(() => preferences(owner));
  const [before, compare] = useState(false);
  const initial = {
    ...defaults,
    ...(prefs.background === "original"
      ? {}
      : { color: prefs.background, remove: true }),
  };
  const [files, setFiles] = useState(batch.photos),
    [index, pick] = useState(0),
    [edits, set] = useState<Edit[]>(() => batch.photos.map(() => initial)),
    [all, apply] = useState(prefs.together),
    [zoom, magnify] = useState(1),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null),
    input = useRef<HTMLInputElement>(null);
  const [addedNotice, setAddedNotice] = useState("");
  const edit = edits[index] || defaults,
    file = files[index];
  function change(update: Partial<Edit>) {
    compare(false);
    set(
      files.map((_, i) =>
        i === index || all
          ? { ...(edits[i] || defaults), ...update }
          : edits[i] || defaults,
      ),
    );
  }

  const research = useRef<{
    file: File;
    request: Promise<import("@/lib/suggestions").Suggestion | null>;
  } | null>(null);
  const cover = files[0];
  useEffect(() => {
    if (!autoSuggest || batch.suggestion || research.current?.file === cover)
      return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      research.current = {
        file: cover,
        request: suggest(cover, controller.signal).catch(() => null),
      };
    }, 250);
    return () => clearTimeout(timer);
  }, [autoSuggest, cover, batch.suggestion]);
  const [preview, setPreview] = useState<{ file: File; image: ImageBitmap }>();
  useEffect(() => {
    let active = true;
    let decoded: ImageBitmap | undefined;
    createImageBitmap(file)
      .then((image) => {
        if (!active) {
          image.close();
          return;
        }
        decoded = image;
        setPreview({ file, image });
      })
      .catch(() => {
        if (active) warn("Could not preview this image.");
      });
    return () => {
      active = false;
      decoded?.close();
    };
  }, [file]);
  useEffect(() => {
    if (!preview || preview.file !== file) return;
    const frame = requestAnimationFrame(() => {
      if (canvas.current)
        draw(canvas.current, preview.image, before ? defaults : edit, 1300);
    });
    return () => cancelAnimationFrame(frame);
  }, [file, preview, before, edit]);
  async function next() {
    lock(true);
    warn("");
    try {
      const photos = [];
      for (const [i, f] of files.entries())
        photos.push(await render(f, edits[i]));
      finish({
        ...batch,
        photos,
        research:
          autoSuggest && research.current?.file === cover
            ? research.current.request
            : undefined,
      });
    } catch {
      warn("Could not process photos. Reset edits or try another file.");
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset
      disabled={busy}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy && input.current) {
          input.current.files = e.dataTransfer.files;
          input.current.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }}
    >
      <div className="bar">
        <h1>Photo studio</h1>
        <p>
          {step && step + " · "}
          {batch.title}
        </p>
        <button className="primary" onClick={() => input.current?.click()}>
          ＋ Upload photos
        </button>
      </div>
      {notice && (
        <p className="workspace-notice" role="status">
          {notice}
        </p>
      )}
      <p className="workspace-notice" role="status">
        {addedNotice}
      </p>
      <input
        type="file"
        hidden
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        ref={input}
        onChange={(e) => {
          const selected = Array.from(e.target.files || []);
          const more = planImport(selected).flatMap((b) => b.photos);
          setFiles([...files, ...more]);
          set([
            ...files.map((_, i) => edits[i] || defaults),
            ...more.map(() => (all ? edit : initial)),
          ]);
          setAddedNotice(skippedNotice(selected.length - more.length));
          e.target.value = "";
        }}
      />
      <div className="studio">
        <div className="rail">
          {files.map((f, i) => (
            <button
              key={i}
              aria-pressed={i === index}
              onClick={() => {
                pick(i);
                warn("");
                magnify(1);
              }}
            >
              <Thumb file={f} />
            </button>
          ))}
          <button className="add" onClick={() => input.current?.click()}>
            ＋ Add photo
          </button>
        </div>
        <div className="stage">
          <canvas
            ref={canvas}
            role="img"
            aria-label={"Preview of " + file.name}
            style={{
              backgroundColor: before ? undefined : edit.color || undefined,
              transform: "scale(" + zoom + ")",
            }}
          />
          <div>
            <button
              aria-label="Zoom out"
              disabled={zoom <= 0.5}
              onClick={() => magnify(Math.max(0.5, zoom - 0.25))}
            >
              <svg
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 10h8 M16 16l6 6 M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0" />
              </svg>
            </button>
            <button
              aria-label="Zoom in"
              disabled={zoom >= 3}
              onClick={() => magnify(Math.min(3, zoom + 0.25))}
            >
              <svg
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 10h8 M10 6v8 M16 16l6 6 M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0" />
              </svg>
            </button>
            <button
              aria-label="Rotate left"
              onClick={() => change({ angle: edit.angle - 90 })}
            >
              <svg
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M3 3v6h6M3 9a9 9 0 1 1 0 6" />
              </svg>
            </button>
            <button
              aria-label="Rotate right"
              onClick={() => change({ angle: edit.angle + 90 })}
            >
              <svg
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M21 3v6h-6M21 9a9 9 0 1 0 0 6" />
              </svg>
            </button>
          </div>
        </div>
        <section className="tools">
          <h2>Edit photo</h2>
          <label>
            Remove background
            <input
              type="checkbox"
              role="switch"
              checked={edit.remove}
              onChange={(e) =>
                change({
                  remove: e.target.checked,
                  color: e.target.checked ? edit.color : "",
                })
              }
            />
          </label>

          <div>
            Background color
            <div className="swatches">
              {["#e7e3df", "#fff", "#caceda", "#18191d", ""].map((color, i) => (
                <button
                  key={color}
                  aria-label={
                    ["Stone", "White", "Gray", "Black", "Transparent"][i]
                  }
                  style={{ backgroundColor: color }}
                  aria-pressed={color === edit.color}
                  onClick={() => change({ color, remove: true })}
                />
              ))}
            </div>
          </div>
          {(["exposure", "contrast", "saturation"] as const).map((k) => (
            <label className="capitalize flex-wrap" key={k}>
              {k}
              <span>{edits[index]?.[k] || 0}</span>
              <input
                type="range"
                min="-80"
                max="80"
                value={edit[k]}
                onChange={(e) => change({ [k]: Number(e.target.value) })}
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => {
                apply(e.target.checked);
                if (e.target.checked) set(files.map(() => edit));
              }}
            />
            Apply to all {files.length}{" "}
            {files.length === 1 ? "photo" : "photos"}
          </label>
          <div className="quickEdits">
            <button aria-pressed={before} onClick={() => compare(!before)}>
              {before ? "Show edits" : "Original"}
            </button>
            <button
              aria-pressed={edit.square}
              onClick={() => change({ square: !edit.square })}
            >
              Square crop
            </button>
            <button
              onClick={async () => {
                try {
                  const result = await render(file, edit);
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(result);
                  a.download = result.name;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                } catch {
                  warn("Could not save photo");
                }
              }}
            >
              Download
            </button>
          </div>
          <div className="studio-submit">
            <button className="primary" onClick={next}>
              {busy
                ? "Processing…"
                : step
                  ? "Continue batch"
                  : "Continue to listing"}
            </button>
          </div>

          <div className="flex justify-between text-sm">
            <button onClick={() => change(defaults)}>Reset edits</button>

            <button
              onClick={() => {
                if (confirm("Discard this import and its edits?")) cancel();
              }}
            >
              Cancel import
            </button>
          </div>
          <details>
            <summary>Photo options</summary>
            <button
              disabled={!index}
              onClick={() => {
                const order = [
                  index,
                  ...files.map((_, i) => i).filter((i) => i !== index),
                ];
                setFiles(order.map((i) => files[i]));
                set(order.map((i) => edits[i] || defaults));
                pick(0);
              }}
            >
              Make cover
            </button>
            {files.length > 1 && (
              <button
                className="secondary"
                onClick={() => {
                  setFiles(files.filter((_, i) => i !== index));
                  set(
                    files.flatMap((_, i) =>
                      i === index ? [] : [edits[i] || defaults],
                    ),
                  );
                  pick(Math.min(index, files.length - 2));
                  magnify(1);
                  warn("");
                }}
              >
                Remove selected photo
              </button>
            )}

            <p>Background removal works best with a plain backdrop.</p>
          </details>
          {error && <p role="alert">{error}</p>}
        </section>
      </div>
      <div className="studio-submit">
        <button className="primary" onClick={next}>
          {busy
            ? "Processing…"
            : step
              ? "Continue batch"
              : "Continue to listing"}
        </button>
      </div>
    </fieldset>
  );
}
function skippedNotice(count: number) {
  return count
    ? `Skipped ${count} unsupported, empty or hidden ${count === 1 ? "file" : "files"}. Choose JPEG, PNG, WebP or GIF photos.`
    : "";
}
export function Importer({
  done,
  onEditing,
  owner = "local",
  autoSuggest = false,
  local = false,
  initial = [],
}: {
  done: (b: Batch[]) => void;
  onEditing: (active: boolean) => void;
  owner?: string;
  autoSuggest?: boolean;
  local?: boolean;
  initial?: Batch[];
}) {
  const files = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  const [groups, select] = useState<Batch[]>(initial),
    [completed, complete] = useState<Batch[]>([]),
    [notice, set] = useState("");
  const batch = groups[0];
  function start(input: File[]) {
    const groups = planImport(input);
    const skipped = input.length - groups.flatMap((g) => g.photos).length;
    set(skippedNotice(skipped));
    if (groups.length) {
      select(groups);
      onEditing(true);
    }
  }
  if (batch)
    return (
      <Editor
        owner={owner}
        autoSuggest={autoSuggest}
        key={batch.path}
        batch={batch}
        step={
          completed.length + groups.length > 1
            ? `Item ${completed.length + 1} of ${completed.length + groups.length}`
            : undefined
        }
        notice={notice}
        finish={(b) => {
          const edited = [...completed, b];
          if (groups.length > 1) {
            complete(edited);
            select(groups.slice(1));
            return;
          }
          complete([]);
          select([]);
          onEditing(false);
          done(edited);
        }}
        cancel={() => {
          complete([]);
          select([]);
          onEditing(false);
        }}
      />
    );
  return (
    <>
      <input
        hidden
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        ref={files}
        onChange={(e) => {
          start(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      <input
        hidden
        type="file"
        multiple
        {...{ webkitdirectory: "" }}
        ref={folder}
        onChange={(e) => {
          start(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      <Start
        local={local}
        choose={() => files.current?.click()}
        folder={() => folder.current?.click()}
        drop={start}
      />
      <p role="status">{notice}</p>
    </>
  );
}
