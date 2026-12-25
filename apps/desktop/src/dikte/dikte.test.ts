import { describe, expect, it } from "vitest";
import { DILLER, type Dil } from "../dil/dil";
import { dikteDiliniKaydet, kayitliDikteDili } from "./dikteDili";
import { soyleneniEkle } from "./soyleneniEkle";

/** The text with `|` where the cursor stands. */
const ekle = (yazili: string, soz: string, dil: Dil = "tr") => {
  const imlec = yazili.indexOf("|");
  const { metin, imlec: yeni } = soyleneniEkle({ metin: yazili.replace("|", ""), imlec }, soz, dil);
  return `${metin.slice(0, yeni)}|${metin.slice(yeni)}`;
};

describe("what was said, put where the cursor stands", () => {
  it("begins an empty text, and goes on after what stands there", () => {
    expect(ekle("|", "Merhaba.")).toBe("Merhaba.|");
    expect(ekle("Merhaba.|", "Nasılsın?")).toBe("Merhaba. Nasılsın?|");
    expect(ekle("Merhaba. |", "Nasılsın?")).toBe("Merhaba. Nasılsın?|");
    expect(ekle("Liste:\n|", "Süt.")).toBe("Liste:\nSüt.|");
  });

  it("keeps what stands on both sides of the cursor", () => {
    expect(ekle("Önce| sonra", "arada")).toBe("Önce arada| sonra");
    expect(ekle("Önce |sonra", "arada")).toBe("Önce arada| sonra");
    expect(ekle("|sonra", "Önce")).toBe("Önce| sonra");
  });

  it("puts no space inside brackets and quotes or before a sign that ends something", () => {
    expect(ekle("(|)", "not")).toBe("(not|)");
    expect(ekle("Dedi ki “|”", "gel")).toBe("Dedi ki “gel|”");
    expect(ekle("Bu|, şu", "o")).toBe("Bu o|, şu");
    expect(ekle("Bu|", ", o")).toBe("Bu, o|");
  });

  it("puts no space between the parts of Japanese and Chinese, and one in Korean", () => {
    expect(ekle("今日は。|", "元気ですか。", "ja")).toBe("今日は。元気ですか。|");
    expect(ekle("你好。|再见", "我很好。", "zh")).toBe("你好。我很好。|再见");
    expect(ekle("안녕하세요.|", "반갑습니다.", "ko")).toBe("안녕하세요. 반갑습니다.|");
  });

  it("puts one sentence after the other when more come", () => {
    const sonuc = ["Bir.", "İki.", "Üç."].reduce((yazili, soz) => ekle(yazili, soz), "A|Z");
    expect(sonuc).toBe("A Bir. İki. Üç.| Z");
  });
});

describe("the language that is dictated in", () => {
  const depo = (deger: string | null = null) => {
    let icinde = deger;
    return {
      getItem: () => icinde,
      setItem: (_: string, yeni: string) => {
        icinde = yeni;
      },
    };
  };

  it("is the interface's own until another is chosen, and then that one", () => {
    for (const dil of DILLER) {
      expect(kayitliDikteDili(dil, depo())).toBe(dil);
    }
    const secilen = depo();
    dikteDiliniKaydet("ja", secilen);
    expect(kayitliDikteDili("tr", secilen)).toBe("ja");
  });

  it("is the interface's own where the storage holds something else or is off", () => {
    expect(kayitliDikteDili("de", depo("xx"))).toBe("de");
    const kapali = {
      getItem: () => {
        throw new Error("off");
      },
      setItem: () => {
        throw new Error("off");
      },
    };
    expect(kayitliDikteDili("fr", kapali)).toBe("fr");
    expect(() => dikteDiliniKaydet("tr", kapali)).not.toThrow();
  });
});
