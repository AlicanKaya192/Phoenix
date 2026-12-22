import { describe, expect, it } from "vitest";
import { parcala, suz } from "./suz";

const komutlar = [
  { ad: "Yeni worktree aç", yer: "Oturum › Worktree" },
  { ad: "Kısayollar", yer: "Ayarlar" },
  { ad: "Görünüm", yer: "Ayarlar" },
  { ad: "İptal ışığı", yer: "Menü" },
  { ad: "Großer Straßenplan", yer: "Menü" },
];
const bul = (sorgu: string) => suz(komutlar, sorgu).map(({ oge }) => oge.ad);

describe("filtering the commands", () => {
  it("lists all of them, in their order, for an empty question", () => {
    expect(bul("  ")).toEqual(komutlar.map(({ ad }) => ad));
  });

  it.each([
    ["kısayol", "Kısayollar"],
    ["KISAYOL", "Kısayollar"],
    ["kisayol", "Kısayollar"],
    ["KİSAYOL", "Kısayollar"],
    ["gorunum", "Görünüm"],
    ["GÖRÜNÜM", "Görünüm"],
    ["iptal isigi", "İptal ışığı"],
    ["IPTAL", "İptal ışığı"],
    ["ıptal", "İptal ışığı"],
    ["strassen", "Großer Straßenplan"],
  ])("finds %s without minding letters' dots, tails or size", (sorgu, ad) => {
    expect(bul(sorgu)).toEqual([ad]);
  });

  it("wants every word, in any order", () => {
    expect(bul("aç worktree")).toEqual(["Yeni worktree aç"]);
    expect(bul("worktree kapat")).toEqual([]);
  });

  it("finds by the menu too, after what is found by name", () => {
    expect(
      suz(
        [
          { ad: "Görünüm", yer: "Ayarlar" },
          { ad: "Ayarlar", yer: "Kenar çubuğu" },
        ],
        "ayarlar",
      ).map(({ oge }) => oge.ad),
    ).toEqual(["Ayarlar", "Görünüm"]);
  });

  it("prefers the start of a word", () => {
    expect(
      suz(
        [
          { ad: "Pencereyi kapat", yer: "" },
          { ad: "Cerceve", yer: "" },
        ],
        "cer",
      ).map(({ oge }) => oge.ad),
    ).toEqual(["Cerceve", "Pencereyi kapat"]);
    expect(
      suz(
        [
          { ad: "Açar", yer: "" },
          { ad: "Araç", yer: "" },
        ],
        "ar",
      ).map(({ oge }) => oge.ad),
    ).toEqual(["Araç", "Açar"]);
  });
});

describe("marking what was found", () => {
  const isaretli = (ad: string, sorgu: string) => {
    const [bulunan] = suz([{ ad, yer: "" }], sorgu);
    return parcala(ad, bulunan?.araliklar ?? []).map(({ metin, vurgulu }) =>
      vurgulu ? `[${metin}]` : metin,
    );
  };

  it("marks the letters of the name as they are written", () => {
    expect(isaretli("Kısayollar", "KISA")).toEqual(["[Kısa]", "yollar"]);
    expect(isaretli("İptal ışığı", "isi")).toEqual(["İptal ", "[ışı]", "ğı"]);
    expect(isaretli("Großer Straßenplan", "ass")).toEqual(["Großer Str", "[aß]", "enplan"]);
  });

  it("marks words that touch or overlap once", () => {
    expect(isaretli("Görünüm", "gör örü")).toEqual(["[Görü]", "nüm"]);
  });

  it("marks nothing for an empty question", () => {
    expect(isaretli("Görünüm", "")).toEqual(["Görünüm"]);
  });

  it("finds a Korean syllable while it is still being written", () => {
    expect(isaretli("세션", "세ㅅ".normalize("NFKD"))).toEqual(["[세션]"]);
  });
});
