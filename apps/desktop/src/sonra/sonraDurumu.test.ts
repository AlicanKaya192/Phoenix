import { describe, expect, it } from "vitest";
import {
  anYaz,
  basHarf,
  gunSecenekleri,
  gununAni,
  hazirZamanlar,
  ilkAlanlar,
  yazilanAn,
} from "./sonraDurumu";

const an = (gun: number, saat: number, dakika = 0) =>
  new Date(2026, 11, gun, saat, dakika).getTime();
const SIMDI = new Date(an(18, 14, 20));

describe("how a moment is written", () => {
  it("names today and tomorrow, and any other day by its date", () => {
    expect(anYaz(an(18, 18), SIMDI, "tr")).toBe("bugün 18:00");
    expect(anYaz(an(19, 8, 30), SIMDI, "tr")).toBe("yarın 08:30");
    expect(anYaz(an(17, 9), SIMDI, "tr")).toBe("dün 09:00");
    expect(anYaz(an(24, 9), SIMDI, "tr")).toBe("24 Ara Per 09:00");
  });

  it("begins a sentence with the capital letter of the language", () => {
    expect(basHarf("içinde", "tr")).toBe("İçinde");
    expect(basHarf("in", "en")).toBe("In");
  });
});

describe("the moments offered at a press", () => {
  it("leaves out what has passed, the soonest first", () => {
    expect(hazirZamanlar(SIMDI, null)).toEqual([
      { ad: "saat", ms: an(18, 15, 20) },
      { ad: "aksam", ms: an(18, 18) },
      { ad: "sabah", ms: an(19, 9) },
    ]);
    const gece = new Date(an(18, 21));
    expect(hazirZamanlar(gece, null).map(({ ad }) => ad)).toEqual(["saat", "sabah"]);
  });

  it("offers the renewal of the usage only when it is known and still to come", () => {
    const adlar = (ms: number | null) => hazirZamanlar(SIMDI, ms).map(({ ad }) => ad);
    expect(adlar(an(18, 17))).toEqual(["saat", "kota", "aksam", "sabah"]);
    expect(adlar(an(18, 14))).not.toContain("kota");
    expect(adlar(null)).not.toContain("kota");
  });
});

describe("the fields of the time", () => {
  it("take no time that has passed and none that cannot be read", () => {
    expect(yazilanAn(0, "14:21", SIMDI)).toBe(an(18, 14, 21));
    expect(yazilanAn(0, "14:20", SIMDI)).toBeNull();
    expect(yazilanAn(1, "9.05", SIMDI)).toBe(an(19, 9, 5));
    expect(yazilanAn(1, "25:00", SIMDI)).toBeNull();
    expect(yazilanAn(1, "", SIMDI)).toBeNull();
  });

  it("begin with the message's own time, or with the next hour for one that is late", () => {
    expect(ilkAlanlar(an(20, 8, 30), SIMDI)).toEqual({ gun: 2, saat: "08:30" });
    expect(ilkAlanlar(an(18, 9), SIMDI)).toEqual({ gun: 0, saat: "15:00" });
    expect(ilkAlanlar(null, new Date(an(18, 23, 30)))).toEqual({ gun: 1, saat: "00:00" });
  });

  it("goes over the end of a month", () => {
    expect(gununAni(SIMDI, 14, 540)).toBe(new Date(2027, 0, 1, 9).getTime());
  });

  it("offer a month of days, and the day of a message that is later than that", () => {
    const gunler = (secili: number) => gunSecenekleri(secili, SIMDI, "tr");
    expect(gunler(0)[0]).toEqual({ deger: "0", ad: "Bugün" });
    expect(gunler(0)).toHaveLength(31);
    expect(gunler(200).at(-1)?.deger).toBe("200");
  });
});
