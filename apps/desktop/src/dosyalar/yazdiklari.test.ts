import { describe, expect, it } from "vitest";
import { yazdiklari } from "./yazdiklari";

const satirlar = (girdi: Parameters<typeof yazdiklari>[0]) =>
  yazdiklari(girdi).map(({ dosya, satirlar }) => [
    dosya,
    satirlar.map(({ isaret, metin }) => isaret + metin),
  ]);

describe("what a call writes", () => {
  it("is the new file, and what goes and comes in one that is changed", () => {
    expect(satirlar({ file_path: "a.py", content: "x = 1\ny = 2\n" })).toEqual([
      ["a.py", ["+x = 1", "+y = 2"]],
    ]);
    expect(satirlar({ file_path: "a.py", old_string: "x = 1", new_string: "x = 3" })).toEqual([
      ["a.py", ["-x = 1", "+x = 3"]],
    ]);
    expect(satirlar({ file_path: "b.py" })).toEqual([]);
  });

  it("is each file of a change of Codex's", () => {
    const changes = [
      { path: "yeni.py", kind: { type: "add" }, diff: "a = 1\n" },
      { path: "eski.py", kind: { type: "update" }, diff: "@@ -1 +1 @@\n b\n-c\n+d\n" },
    ];
    expect(satirlar({ changes })).toEqual([
      ["yeni.py", ["+a = 1"]],
      ["eski.py", [" b", "-c", "+d"]],
    ]);
  });
});
