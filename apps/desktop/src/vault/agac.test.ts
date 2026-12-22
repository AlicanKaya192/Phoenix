import { describe, expect, it } from "vitest";
import { agacSatirlari, klasoru, notAdi } from "./agac";
import { bagHedefi, govde } from "./notMetni";

const cizgi = (satirlar: ReturnType<typeof agacSatirlari>) =>
  satirlar.map(
    ({ ad, derinlik, klasorMu }) => `${" ".repeat(derinlik)}${ad}${klasorMu ? "/" : ""}`,
  );

describe("the vault's tree", () => {
  const notlar = [
    "z.md",
    "kararlar/ADR-10.md",
    "kararlar/ADR-2.md",
    "Çalışma/a.md",
    "kararlar/eski/x.md",
  ];

  it("has folders before notes, in the order of the language and of numbers", () => {
    expect(cizgi(agacSatirlari(notlar, ["kararlar", "Dosya", "Boş"], new Set(), "tr"))).toEqual([
      "Boş/",
      "Çalışma/",
      " a.md",
      "Dosya/",
      "kararlar/",
      " eski/",
      "  x.md",
      " ADR-2.md",
      " ADR-10.md",
      "z.md",
    ]);
  });

  it("leaves out what is in a closed folder, but not the folder", () => {
    expect(cizgi(agacSatirlari(notlar, [], new Set(["kararlar"]), "tr"))).toEqual([
      "Çalışma/",
      " a.md",
      "kararlar/",
      "z.md",
    ]);
  });

  it("names a note without its folder and extension", () => {
    expect(notAdi("a/b/ADR-001 Rust çekirdek.MD")).toBe("ADR-001 Rust çekirdek");
    expect(klasoru("a/b/c.md")).toBe("a/b");
    expect(klasoru("c.md")).toBe("");
  });
});

describe("the text of a note", () => {
  it("is shown without the fields at its start, and only those", () => {
    expect(govde("---\ntags: [a]\n---\n# B\n---\nson")).toBe("# B\n---\nson");
    expect(govde("---\n---\nx")).toBe("x");
    expect(govde("---\ntags: [a]\n")).toBe("---\ntags: [a]\n");
    expect(govde("x\n---\na: 1\n---\n")).toBe("x\n---\na: 1\n---\n");
  });

  it("tells the vault's own links from every other address", () => {
    expect(bagHedefi("https://example.org")).toBeNull();
    expect(bagHedefi(undefined)).toBeNull();
    expect(bagHedefi("phoenix-not:%E0%A4%A")).toBeNull();
    expect(bagHedefi("phoenix-not:ADR-001%20Rust")).toBe("ADR-001 Rust");
  });
});
