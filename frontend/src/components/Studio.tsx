import { useRef, useEffect, useState } from "react";
import { planImport, type Batch } from "@/lib/photoImport";
import { Start } from "./Workspace";
const defaults = {
  exposure: 0,
  contrast: 0,
  remove: false,
  color: "",
  angle: 0,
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
  canvas.width = edit.angle % 180 ? h : w;
  canvas.height = edit.angle % 180 ? w : h;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((edit.angle * Math.PI) / 180);
  ctx.filter =
    "brightness(" +
    (100 + edit.exposure) +
    "%) contrast(" +
    (100 + edit.contrast) +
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
}: {
  batch: Batch;
  finish: (batch: Batch) => void;
  cancel: () => void;
  step?: string;
  notice: string;
}) {
  const [files, setFiles] = useState(batch.photos),
    [index, pick] = useState(0),
    [edits, set] = useState<Edit[]>([]),
    [all, apply] = useState(false),
    [zoom, magnify] = useState(1),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null),
    input = useRef<HTMLInputElement>(null);
  const [addedNotice, setAddedNotice] = useState("");
  const edit = edits[index] || defaults,
    file = files[index];
  function change(update: Partial<Edit>) {
    set(
      files.map((_, i) =>
        i === index || all
          ? { ...(edits[i] || defaults), ...update }
          : edits[i] || defaults,
      ),
    );
  }
  useEffect(() => {
    let active = true;
    createImageBitmap(file)
      .then((img) => {
        try {
          if (active) draw(canvas.current!, img, edit, 1300);
        } finally {
          img.close();
        }
      })
      .catch(() => {
        if (active) warn("Could not preview this image.");
      });
    return () => {
      active = false;
    };
  }, [file, edit]);
  async function next() {
    lock(true);
    warn("");
    try {
      const photos = [];
      for (const [i, f] of files.entries())
        photos.push(await render(f, edits[i]));
      finish({ ...batch, photos });
    } catch {
      warn("Could not process photos. Reset edits or try another file.");
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset disabled={busy}>
      <div className="bar">
        <h1>Photo studio</h1>
        <p>
          {step && step + " · "}
          {batch.title}
        </p>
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
            ...more.map(() => (all ? edit : defaults)),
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
              backgroundColor: edit.color || undefined,
              transform: "scale(" + zoom + ")",
            }}
          />
          <div>
            <button
              aria-label="Zoom out"
              disabled={zoom <= 0.5}
              onClick={() => magnify(Math.max(0.5, zoom - 0.25))}
            >
              −
            </button>
            <button
              aria-label="Zoom in"
              disabled={zoom >= 3}
              onClick={() => magnify(Math.min(3, zoom + 0.25))}
            >
              ＋
            </button>
            <button
              aria-label="Rotate left"
              onClick={() => change({ angle: edit.angle - 90 })}
            >
              ↶
            </button>
            <button
              aria-label="Rotate right"
              onClick={() => change({ angle: edit.angle + 90 })}
            >
              ↷
            </button>
          </div>
        </div>
        <section className="tools">
          <h2>Edit photo</h2>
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
          {edit.remove && (
            <p className="text-sm">
              Works best with a plain background. Check the edges before
              continuing.
            </p>
          )}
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
          {(["exposure", "contrast"] as const).map((k) => (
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
              }}
            />
            Apply changes to all photos
          </label>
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
  studio,
  local = false,
  initial = [],
}: {
  done: (b: Batch[]) => void;
  onEditing: (active: boolean) => void;
  studio: boolean;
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
        studio={studio}
        local={local}
        choose={() => files.current?.click()}
        folder={() => folder.current?.click()}
        drop={start}
      />
      <p role="status">{notice}</p>
    </>
  );
}
