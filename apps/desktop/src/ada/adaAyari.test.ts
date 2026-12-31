import { beforeEach, describe, expect, it } from "vitest";
import { type AdaAyari, adayiKaydet, kayitliAda, VARSAYILAN_ADA } from "./adaAyari";

const SECILEN: AdaAyari = {
  goster: false,
  neZaman: "her",
  ekran: "fare",
  uzerineGelinceAc: false,
  onay: false,
  paylasimdaGizle: false,
  komut: false,
  tamEkrandaGizle: false,
  karakter: "canli",
  sor: "alt",
  baslangic: { runs_on: { agent: "claude", model: "opus" }, effort: "high" },
};

beforeEach(() => localStorage.clear());

describe("the saved island", () => {
  it("is as designed until the user changes it: hidden from captures and films", () => {
    expect(kayitliAda()).toEqual(VARSAYILAN_ADA);
    expect(VARSAYILAN_ADA).toMatchObject({ paylasimdaGizle: true, tamEkrandaGizle: true });
  });

  it("comes back as it was chosen", () => {
    adayiKaydet(SECILEN);

    expect(kayitliAda()).toEqual(SECILEN);
  });

  it.each([{ runs_on: { agent: "hal", model: "9000" } }, { runs_on: { agent: "codex" } }, "opus"])(
    "begins with whom was picked last where it does not know %j",
    (baslangic) => {
      const kayit = JSON.stringify({ ...SECILEN, baslangic });

      expect(kayitliAda({ getItem: () => kayit }).baslangic).toEqual({});
    },
  );

  it("puts the default in place of what makes no sense", () => {
    const kayit = JSON.stringify({ ...SECILEN, neZaman: "asla", ekran: 3, onay: "evet" });

    expect(kayitliAda({ getItem: () => kayit })).toEqual({
      ...SECILEN,
      neZaman: "calisirken",
      ekran: "ana",
      onay: true,
    });
  });

  it.each(["", "null", "[]", "7", "{bozuk"])("is the default for %j", (kayit) => {
    expect(kayitliAda({ getItem: () => kayit })).toEqual(VARSAYILAN_ADA);
  });
});
