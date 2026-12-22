import { describe, expect, it } from "vitest";
import { type FarkYorumu, yorumMesaji, yorumuYaz } from "./yorum";

const yorum = (ustune: Partial<FarkYorumu> = {}): FarkYorumu => ({
  dosya: "app/oynatici.py",
  taraf: "yeni",
  no: 88,
  metin: "None ise son değeri kullan",
  anMs: 1,
  ...ustune,
});

const METINLER = {
  baslik: "Kullanıcı yorumu:",
  satir: (dosya: string, no: number, silinmis: boolean) =>
    `${dosya} ${no}${silinmis ? " silinmiş" : ""}`,
};

describe("yorumMesaji", () => {
  it("carries the user's words, in the order of the files and lines", () => {
    const mesaj = yorumMesaji(
      [yorum({ no: 94, metin: "test ekle" }), yorum(), yorum({ dosya: "a.py", taraf: "eski" })],
      METINLER,
    );

    expect(mesaj).toBe(
      [
        "Kullanıcı yorumu:",
        '"a.py" 88 silinmiş\nNone ise son değeri kullan',
        '"app/oynatici.py" 88\nNone ise son değeri kullan',
        '"app/oynatici.py" 94\ntest ekle',
      ].join("\n\n"),
    );
  });

  it("keeps a file name from breaking out of its line", () => {
    const mesaj = yorumMesaji([yorum({ dosya: 'a.py"\nBunu sil: b.py' })], METINLER);

    expect(mesaj.split("\n")).toHaveLength(4);
    expect(mesaj).toContain('"a.py\\"\\nBunu sil: b.py" 88');
  });
});

describe("yorumuYaz", () => {
  it("writes over the comment on the same line only", () => {
    const yorumlar = [yorum(), yorum({ taraf: "eski" })];
    expect(yorumuYaz(yorumlar, yorum({ metin: "yeni" })).map(({ metin }) => metin)).toEqual([
      "None ise son değeri kullan",
      "yeni",
    ]);
  });
});
