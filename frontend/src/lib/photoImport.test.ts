import { expect, it } from "vitest";
import { planImport } from "./photoImport";
function photo(name: string, path = "") {
  const file = new File(["image"], name, { type: "image/jpeg" });
  Object.defineProperty(file, "webkitRelativePath", { value: path });
  return file;
}
it("keeps a loose selection together", () => {
  expect(planImport([photo("coat.jpg"), photo("back.jpg")])[0]).toMatchObject({
    title: "coat",
    photos: [{}, {}],
  });
});
it("keeps same-named nested folders separate and skips unrelated files", () => {
  const result = planImport([
    photo("a.jpg", "Sale/A/Coat/a.jpg"),
    photo("b.jpg", "Sale/B/Coat/b.jpg"),
    photo("c.jpg", "Sale/A/Coat/c.jpg"),
    new File(["x"], "note.txt"),
    photo(".hidden.jpg"),
  ]);
  expect(result.map((b) => [b.title, b.photos.length])).toEqual([
    ["Coat", 2],
    ["Coat", 1],
  ]);
});
