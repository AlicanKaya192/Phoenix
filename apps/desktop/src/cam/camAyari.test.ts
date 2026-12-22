import { beforeEach, describe, expect, it } from "vitest";
import { type CamAyari, camAyariniKaydet, kayitliCamAyari, VARSAYILAN_CAM } from "./camAyari";

const SECILEN: CamAyari = {
  acik: true,
  manzara: "ogle-yaylasi",
  dosyadan: true,
  ortu: 80,
  bulaniklik: 12,
  yer: "kenar",
};

beforeEach(() => localStorage.clear());

function kayittan(kayit: string): CamAyari {
  return kayitliCamAyari({ getItem: () => kayit });
}

describe("the saved glass", () => {
  it("is off until the user turns it on", () => {
    expect(kayitliCamAyari()).toEqual(VARSAYILAN_CAM);
    expect(VARSAYILAN_CAM.acik).toBe(false);
  });

  it("comes back as it was chosen", () => {
    camAyariniKaydet(SECILEN);

    expect(kayitliCamAyari()).toEqual(SECILEN);
  });

  it("keeps the good parts of a record and puts the default in place of the others", () => {
    const kayit = JSON.stringify({
      acik: "evet",
      manzara: "https://example.com/a.png",
      dosyadan: 1,
      ortu: 400,
      bulaniklik: 12,
      yer: "tavan",
    });

    expect(kayittan(kayit)).toEqual({ ...VARSAYILAN_CAM, bulaniklik: 12 });
  });

  it.each(["", "null", "[]", "7", '"x"', "{bozuk"])("is off when the record is %j", (kayit) => {
    expect(kayittan(kayit)).toEqual(VARSAYILAN_CAM);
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

    expect(kayitliCamAyari(kapali)).toEqual(VARSAYILAN_CAM);
    expect(() => camAyariniKaydet(SECILEN, kapali)).not.toThrow();
  });
});
