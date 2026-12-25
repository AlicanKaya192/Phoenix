import { describe, expect, it } from "vitest";
import { anlikEmirler, bittiMi } from "./anlikEmir";
import {
  type Gun,
  gunun,
  type Hava,
  havaEki,
  havaSorusu,
  havaSozu,
  kacGunSonra,
  yerinde,
} from "./hava";

/** A Friday. */
const AN = new Date(2026, 11, 25, 22, 30);

describe("a question about the weather", () => {
  it.each<[string, string | null, Gun, boolean]>([
    ["Hava nasıl?", null, 0, false],
    ["Ankara'da hava nasıl?", "Ankara", 0, false],
    ["Yarın Ankara'da hava nasıl olacak?", "Ankara", 1, false],
    ["Phoenix, İzmir’de yarın yağmur yağacak mı?", "İzmir", 1, true],
    ["Ankara'nın 26 Aralık'taki hava durumu nedir?", "Ankara", { gun: 26, ay: 11 }, false],
    ["Öbür gün hava kaç derece olacak?", null, 2, false],
    ["Cumartesi günü Muş'ta hava nasıl?", "Muş", { haftaninGunu: 6 }, false],
    ["Kars hava durumu", "Kars", 0, false],
    ["Antep'te hava soğuk mu?", "Gaziantep", 0, false],
    ["Bugün dışarıda hava sıcak mı?", null, 0, false],
    ["What's the weather like in New York tomorrow?", "New York", 1, false],
    ["Will it rain in London on Monday?", "London", { haftaninGunu: 1 }, true],
    ["How's the weather?", null, 0, false],
    // The ear writes the names of towns as other words.
    ["Yarın muşta yağmur yağacak.", "Muş", 1, true],
    ["ankara hava nasıl", "Ankara", 0, false],
    ["Hava şanlıurfada nasıl?", "Şanlıurfa", 0, false],
    ["Bugün urfanın hava durumu", "Şanlıurfa", 0, false],
    ["What will the weather be on December 28th in Paris?", "Paris", { gun: 28, ay: 11 }, false],
  ])("is known: %s", (metin, yer, gun, yagis) => {
    expect(havaSorusu(metin)).toEqual({ yer, gun, yagis });
    expect(anlikEmirler(metin)).toEqual([
      { emir: { tur: "hava", soru: { yer, gun, yagis } }, soz: metin },
    ]);
    // A day or a place may still follow.
    expect(bittiMi(metin)).toBe(false);
  });

  it.each([
    "Hafta sonu hava nasıl?",
    "Hava karşıyakada nasıl?",
    "Hava vanilyalı mı?",
    "Haftaya Ankara'da hava nasıl olacak?",
    "Dün hava nasıldı?",
    "Hava durumu uygulaması yaz.",
    "Hava nasıl, ne giyeyim?",
    "Havalimanına nasıl giderim?",
    "Fırın kaç derece olmalı?",
    "Bu ay kar ne kadar?",
    "Ankara'da kaç kişi yaşıyor?",
    "Ankara'da hava ve İzmir'de trafik nasıl?",
    "Google'da hava durumu ara.",
    "What's the weather app called?",
    "",
  ])("is no other question: %s", (metin) => {
    expect(havaSorusu(metin)).toBeNull();
  });

  it("goes on with another day or place, and takes nothing else for one", () => {
    const once = { yer: "Ankara", gun: 0, yagis: true };
    expect(havaEki("Peki yarın?", once, false)).toEqual({ ...once, gun: 1 });
    expect(havaEki("Ya İzmir'de?", once, false)).toEqual({ ...once, yer: "İzmir" });
    expect(havaEki("Ya izmir.", once, false)).toEqual({ ...once, yer: "İzmir" });
    expect(havaEki("muşta?", once, false)).toEqual({ ...once, yer: "Muş" });
    expect(havaEki("And in London on Monday?", once, false)).toEqual({
      ...once,
      yer: "London",
      gun: { haftaninGunu: 1 },
    });
    for (const baska of ["Evet.", "Teşekkürler.", "Paint'i aç.", "Yarın beni uyandır."]) {
      expect(havaEki(baska, once, false), baska).toBeNull();
    }
    // Asked for the place, one says no more than its name.
    expect(havaEki("Ankara.", { ...once, yer: null }, true)).toEqual(once);
    expect(havaEki("boş ver", { ...once, yer: null }, true)).toBeNull();
  });
});

describe("the day it is asked for", () => {
  it.each<[Gun, number | null, string | null]>([
    [0, 0, null],
    [1, 1, "2026-12-26"],
    [{ haftaninGunu: 5 }, 0, null],
    [{ haftaninGunu: 6 }, 1, "2026-12-26"],
    [{ haftaninGunu: 4 }, 6, "2026-12-31"],
    [{ gun: 26, ay: 11 }, 1, "2026-12-26"],
    [{ gun: 2, ay: 0 }, 8, "2027-01-02"],
    [{ gun: 9, ay: 0 }, 15, "2027-01-09"],
    [{ gun: 10, ay: 0 }, null, null],
    [{ gun: 24, ay: 11 }, null, null],
  ])("%j", (gun, sonra, tarih) => {
    expect(kacGunSonra(gun, AN)).toBe(sonra);
    if (sonra !== null) {
      expect(gunun(AN, sonra)).toBe(tarih);
    }
  });
});

describe("the answer", () => {
  const YARIN: Hava = { place: "Ankara", now: null, low: 4, high: 11, code: 80, rain: 45 };
  const soz = (hava: Partial<Hava>, ek: { yagis?: boolean; sonra?: number }, dil: "tr" | "en") =>
    havaSozu({ ...YARIN, ...hava }, { yagis: false, sonra: 1, an: AN, ...ek }, dil, true);

  it("says the day, the degrees and the rain, in words", () => {
    expect(soz({}, {}, "tr")).toBe(
      "Ankara'da yarın dört ile on bir derece arası, sağanak yağışlı, yağış ihtimali yüzde kırk beş.",
    );
    expect(soz({}, {}, "en")).toBe(
      "In Ankara tomorrow between four and eleven degrees, showers, forty-five percent chance of rain.",
    );
    expect(soz({ low: -5, high: -5, code: 71 }, { sonra: 3 }, "tr")).toBe(
      "Ankara'da yirmi sekiz Aralık Pazartesi eksi beş derece, karlı, yağış ihtimali yüzde kırk beş.",
    );
    const bugun = { now: { degrees: 12, code: 3 }, code: 2, rain: 5 };
    expect(soz(bugun, { sonra: 0 }, "tr")).toBe(
      "Ankara'da şu an on iki derece, kapalı. Bugün dört ile on bir derece arası, parçalı bulutlu.",
    );
    expect(soz(bugun, { sonra: 0, yagis: true }, "en")).toBe(
      "In Ankara it's twelve degrees now, overcast. Today between four and eleven degrees, partly cloudy, five percent chance of rain.",
    );
  });

  it("calls no day rainy on which it is not likely to rain", () => {
    expect(soz({ code: 66, rain: 0 }, {}, "tr")).toBe(
      "Ankara'da yarın dört ile on bir derece arası.",
    );
    expect(soz({ code: 66, rain: 0 }, { yagis: true }, "tr")).toBe(
      "Ankara'da yarın dört ile on bir derece arası, yağış ihtimali yüzde sıfır.",
    );
    expect(soz({ code: 66, rain: null }, {}, "tr")).toMatch(/yağmurlu\.$/);
  });

  it("is shown in digits", () => {
    const metin = havaSozu({ ...YARIN, low: -2 }, { yagis: false, sonra: 1, an: AN }, "tr", false);
    expect(metin).toBe(
      "Ankara'da yarın -2 ile 11 derece arası, sağanak yağışlı, yağış ihtimali yüzde 45.",
    );
  });

  it.each([
    ["Ankara", "Ankara'da"],
    ["İzmir", "İzmir'de"],
    ["Muş", "Muş'ta"],
    ["Gaziantep", "Gaziantep'te"],
    ["Iğdır", "Iğdır'da"],
    ["New York", "New York'ta"],
  ])("puts the right ending to %s", (ad, sonuc) => {
    expect(yerinde(ad)).toBe(sonuc);
  });
});
