import { describe, expect, it } from "vitest";
import { type BelgeYeri, baglantiYap, bicimle, hucreyiYaz } from "./duzenle";

/** Where `parca` stands in the source, and the words picked in it. */
function yer(
  kaynak: string,
  parca: string,
  secim: Partial<Omit<BelgeYeri, "bas" | "son">> = {},
): BelgeYeri {
  const bas = kaynak.indexOf(parca);
  return { bas, son: bas + parca.length, tur: "p", metin: parca, kacinci: 0, ...secim };
}

describe("a cell", () => {
  const TABLO = "| No | Öncelik |\n| --- | --- |\n| 1 | İlk |\n| 2 | Sonraki |";

  it("holds the choice, and nothing else moves", () => {
    for (const hucre of ["| İlk |", "| İlk ", " İlk "]) {
      expect(hucreyiYaz(TABLO, yer(TABLO, hucre), "Belki")).toBe(TABLO.replace("İlk", "Belki"));
    }
  });

  it("is filled when it was empty, and keeps a pipe for a word", () => {
    const bos = "| a | b |\n| - | - |\n| 1 | |";
    const son = { ...yer(bos, "| |") };
    expect(hucreyiYaz(bos, son, "x|y")).toBe("| a | b |\n| - | - |\n| 1 | x\\|y |");
  });
});

describe("words", () => {
  it("get bold and slanted, and lose it the second time", () => {
    const kaynak = "Bir iki üç.";
    const iki = yer(kaynak, kaynak, { metin: "iki" });
    const kalin = bicimle(kaynak, iki, "kalin");
    expect(kalin).toBe("Bir **iki** üç.");
    expect(bicimle("Bir **iki** üç.", { ...iki, son: 15 }, "kalin")).toBe(kaynak);
    expect(bicimle(kaynak, iki, "italik")).toBe("Bir *iki* üç.");
    expect(bicimle("Bir *iki* üç.", { ...iki, son: 13 }, "italik")).toBe(kaynak);
    // Bold words are not slanted ones.
    expect(bicimle("Bir **iki** üç.", { ...iki, son: 15 }, "italik")).toBe("Bir ***iki*** üç.");
  });

  it("are the ones that were picked, not the same ones before them or in an address", () => {
    const kaynak = "ada ve [yol](https://ada.test) ve ada";
    const ikinci = yer(kaynak, kaynak, { metin: "ada", kacinci: 1 });
    expect(bicimle(kaynak, ikinci, "kalin")).toBe("ada ve [yol](https://ada.test) ve **ada**");
  });

  it("stay as they are where their source does not read like them", () => {
    const kaynak = "Bir **iki** üç, `kod`";
    expect(bicimle(kaynak, yer(kaynak, kaynak, { metin: "iki üç" }), "kalin")).toBeNull();
    expect(bicimle(kaynak, yer(kaynak, kaynak, { metin: "kod" }), "kalin")).toBeNull();
    expect(baglantiYap(kaynak, yer(kaynak, kaynak, { metin: "yok" }), "https://a.test")).toBeNull();
  });

  it("of more than one cell or line are left alone", () => {
    const satir = "| 1 | Masa | İlk |";
    const hepsi = yer(satir, satir, { tur: "tr", metin: "1 | Masa | İlk" });
    expect(bicimle(satir, hepsi, "kalin")).toBeNull();
    expect(bicimle(satir, { ...hepsi, metin: "Masa" }, "kalin")).toBe("| 1 | **Masa** | İlk |");
    expect(bicimle("a\nb", yer("a\nb", "a\nb"), "italik")).toBeNull();
  });

  it("become a link only to an address of the web", () => {
    const kaynak = "Işık masası lazım";
    const masa = yer(kaynak, kaynak, { metin: "Işık masası" });
    expect(baglantiYap(kaynak, masa, " https://a.test/x(1) ")).toBe(
      "[Işık masası](https://a.test/x%281%29) lazım",
    );
    for (const adres of ["", "a b", "javascript:alert(1)", "file:///c:/x"]) {
      expect(baglantiYap(kaynak, masa, adres)).toBeNull();
    }
  });
});

describe("a block", () => {
  const KAYNAK = "# Oyun\n\nMasa ve\nfiş\n\n- bir\n- iki\n- üç";

  it("becomes a heading and a paragraph again", () => {
    expect(bicimle(KAYNAK, yer(KAYNAK, "Masa ve\nfiş"), "baslik")).toBe(
      KAYNAK.replace("Masa ve\nfiş", "## Masa ve fiş"),
    );
    expect(bicimle(KAYNAK, yer(KAYNAK, "# Oyun", { tur: "h1" }), "baslik")).toBe(
      KAYNAK.replace("# Oyun", "Oyun"),
    );
  });

  it("becomes an item, and an item a paragraph of its own", () => {
    expect(bicimle(KAYNAK, yer(KAYNAK, "Masa ve\nfiş"), "liste")).toBe(
      KAYNAK.replace("Masa ve\nfiş", "- Masa ve fiş"),
    );
    expect(bicimle(KAYNAK, yer(KAYNAK, "- iki", { tur: "li" }), "liste")).toBe(
      "# Oyun\n\nMasa ve\nfiş\n\n- bir\n\niki\n\n- üç",
    );
  });

  it("of another kind has no such form", () => {
    const tablo = "| a |\n| - |\n| 1 |";
    expect(bicimle(tablo, yer(tablo, "| 1 |", { tur: "tr" }), "baslik")).toBeNull();
    const ic = "- bir\n  - alt";
    expect(bicimle(ic, yer(ic, ic, { tur: "li" }), "liste")).toBeNull();
    expect(bicimle("## Oyun", yer("## Oyun", "## Oyun", { tur: "h2" }), "liste")).toBeNull();
  });
});
