import { describe, expect, it } from "vitest";
import { dosyaYolu, yollariAyir, yollariKisalt } from "./dosyaYolu";

const KLASOR = "C:\\kod\\proje";

describe("dosyaYolu", () => {
  it.each([
    ["C:\\Users\\a\\ödev.pdf", "C:\\Users\\a\\ödev.pdf"],
    ["C:/Users/a/x.pdf", "C:\\Users\\a\\x.pdf"],
    ["C:%5CUsers%5Ca%5C%C3%B6dev%20son.pdf", "C:\\Users\\a\\ödev son.pdf"],
    ["file:///C:/a/x.pdf", "C:\\a\\x.pdf"],
    ["/C:/a/x.pdf", "C:\\a\\x.pdf"],
    ["C:\\a\\x.ts:12", "C:\\a\\x.ts"],
    ["C:\\a\\x.ts#L12-L20", "C:\\a\\x.ts"],
    ["src/x.ts:12:4", "C:\\kod\\proje\\src\\x.ts"],
    ["./README.md", "C:\\kod\\proje\\README.md"],
  ])("finds the file %s leads to", (adres, yol) => {
    expect(dosyaYolu(adres, KLASOR)).toBe(yol);
  });

  it.each([
    "https://example.com/a.pdf",
    "mailto:a@example.com",
    "javascript:alert(1)",
    "\\\\sunucu\\paylasim\\x.pdf",
    "//sunucu/x.pdf",
    "%5C%5Csunucu%5Cx.pdf",
    "file://sunucu/x.pdf",
    "file:////sunucu/x.pdf",
    "/etc/passwd",
    "#baslik",
    "%",
    "",
  ])("takes %s for no file of this computer", (adres) => {
    expect(dosyaYolu(adres, KLASOR)).toBeNull();
  });

  it("knows where a relative path begins only with the folder of the chat", () => {
    expect(dosyaYolu("docs/plan.md", null)).toBeNull();
    expect(dosyaYolu("docs/plan.md", "/home/a/proje/")).toBe("/home/a/proje/docs/plan.md");
    expect(dosyaYolu("/home/a/x.md", "/home/a/proje")).toBe("/home/a/x.md");
  });
});

const yollar = (metin: string) =>
  yollariAyir(metin)
    .filter(({ yolMu }) => yolMu)
    .map((parca) => parca.metin);

describe("yollariAyir", () => {
  it.each([
    [
      "Hazır: C:\\Users\\A\\Desktop\\Odev_1\\Odev_1.pdf.",
      ["C:\\Users\\A\\Desktop\\Odev_1\\Odev_1.pdf"],
    ],
    ["(C:/a b/c.txt) ve D:\\x.y\\z.md", ["C:/a b/c.txt", "D:\\x.y\\z.md"]],
    ["C:\\a.txt ve b/c.txt", ["C:\\a.txt"]],
    ["https://a.com/b.txt ve src/a.ts", []],
    ["yalnızca söz", []],
  ])("finds the full paths of %j", (metin, beklenen) => {
    expect(yollar(metin)).toEqual(beklenen);
  });

  it("loses no letter", () => {
    const metin = "önce C:\\a\\b.txt, sonra D:\\c.md bitti";
    expect(
      yollariAyir(metin)
        .map((parca) => parca.metin)
        .join(""),
    ).toBe(metin);
  });
});

describe("yollariKisalt", () => {
  it.each([
    ["Rapor `C:\\a b\\rapor son.pdf` oldu.", "Rapor rapor son.pdf oldu."],
    ["C:\\a\\x.pdf hazır.", "x.pdf hazır."],
    ["Bitti.\n\n`C:\\a\\x.pdf`", "Bitti."],
    ["Başka?\n\n- C:\\a\\x.pdf\n- C:\\a\\y.pdf", "Başka?"],
    ["`C:\\a\\x.pdf`", "x.pdf"],
    ["`npm test` geçti.", "`npm test` geçti."],
  ])("says of %j what is worth hearing", (metin, soz) => {
    expect(yollariKisalt(metin)).toBe(soz);
  });
});
