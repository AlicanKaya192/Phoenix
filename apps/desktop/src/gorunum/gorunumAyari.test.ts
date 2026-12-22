import { beforeEach, describe, expect, it } from "vitest";
import {
  type GorunumAyari,
  gorunumuKaydet,
  kayitliGorunum,
  VARSAYILAN_GORUNUM,
} from "./gorunumAyari";

const SECILEN: GorunumAyari = {
  yaziBoyutu: 115,
  yogunluk: "siki",
  kodYazisi: "sistem",
  akici: false,
  kor: false,
  azHareket: false,
};

beforeEach(() => localStorage.clear());

const kayittan = (kayit: string) => kayitliGorunum({ getItem: () => kayit });

describe("the saved appearance", () => {
  it("is the approved design until the user changes it", () => {
    expect(kayitliGorunum()).toEqual({
      yaziBoyutu: 100,
      yogunluk: "dengeli",
      kodYazisi: "jetbrains",
      akici: true,
      kor: true,
      azHareket: null,
    });
  });

  it("comes back as it was chosen", () => {
    gorunumuKaydet(SECILEN);

    expect(kayitliGorunum()).toEqual(SECILEN);
  });

  it("keeps the good parts of a record and puts the default in place of the others", () => {
    const kayit = JSON.stringify({
      yaziBoyutu: 400,
      yogunluk: "bol",
      kodYazisi: "url(https://example.com/a)",
      akici: "hayır",
      kor: false,
      azHareket: 1,
    });

    expect(kayittan(kayit)).toEqual({ ...VARSAYILAN_GORUNUM, kor: false });
  });

  it.each([75, 102, 135, 100.5, "100", null])("does not take %j as a text size", (yaziBoyutu) => {
    expect(kayittan(JSON.stringify({ yaziBoyutu })).yaziBoyutu).toBe(100);
  });

  it.each(["", "null", "[]", "7", '"x"', "{bozuk"])("is the default for %j", (kayit) => {
    expect(kayittan(kayit)).toEqual(VARSAYILAN_GORUNUM);
  });

  it("does without storage", () => {
    const kapali = {
      getItem: () => {
        throw new Error("storage is off");
      },
      setItem: () => {
        throw new Error("storage is off");
      },
    };

    expect(kayitliGorunum(kapali)).toEqual(VARSAYILAN_GORUNUM);
    expect(() => gorunumuKaydet(SECILEN, kapali)).not.toThrow();
  });
});
