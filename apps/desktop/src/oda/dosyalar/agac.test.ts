import { describe, expect, it } from "vitest";
import type { ChangedFile } from "../../protokol/uretilen/ChangedFile";
import { agacSatirlari } from "./agac";

const dosya = (path: string, hidden = false): ChangedFile => ({
  path,
  old_path: null,
  kind: "modified",
  added: 0,
  removed: 0,
  binary: false,
  hidden,
});

const cizim = (yollar: ChangedFile[]) =>
  agacSatirlari(yollar).map(({ derinlik, ad }) => `${"  ".repeat(derinlik)}${ad}`);

describe("the tree of the changed files", () => {
  it("puts folders before files, each folder once, and hidden files last with their path", () => {
    expect(
      cizim([
        dosya("CHANGELOG.md"),
        dosya("app/.env", true),
        dosya("app/ana.py"),
        dosya("app/ders/durum.py"),
        dosya("app/ders/oynatici.py"),
        dosya("tests/test_a.py"),
      ]),
    ).toEqual([
      "app/",
      "  ders/",
      "    durum.py",
      "    oynatici.py",
      "  ana.py",
      "tests/",
      "  test_a.py",
      "CHANGELOG.md",
      "app/.env",
    ]);
  });

  it("does not mix up folders that share a name", () => {
    const satirlar = agacSatirlari([dosya("a/ui/x.py"), dosya("b/ui/x.py")]);
    expect(new Set(satirlar.map(({ yol }) => yol)).size).toBe(6);
  });

  it("is empty without changes", () => {
    expect(agacSatirlari([])).toEqual([]);
  });
});
