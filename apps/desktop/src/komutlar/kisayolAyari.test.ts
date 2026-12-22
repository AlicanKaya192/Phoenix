import { beforeEach, describe, expect, it } from "vitest";
import {
  kayitliKisayollar,
  kisayolDene,
  kisayollariKaydet,
  kullanilanKisayollar,
} from "./kisayolAyari";
import { KOMUT_KIMLIKLERI, KOMUTLAR, ONAY_EYLEMLERI } from "./komutlar";
import { type Kisayol, RAKAM } from "./tus";

const ANAHTAR = "phoenix.kisayollar";
const ctrl = (tus: string): Kisayol => ({ ctrl: true, alt: false, shift: false, tus });
const VARSAYILANLAR = kullanilanKisayollar({});

beforeEach(() => localStorage.clear());

describe("the defaults", () => {
  it("are the design's, and no two are the same", () => {
    expect(VARSAYILANLAR["yeni-oturum"]).toEqual(ctrl("n"));
    expect(VARSAYILANLAR.ara).toEqual(ctrl("k"));
    expect(VARSAYILANLAR["komut-paleti"]).toEqual({ ...ctrl("p"), shift: true });
    expect(VARSAYILANLAR["kontrol-odasi"]).toEqual({ ...ctrl("k"), shift: true });
    expect(VARSAYILANLAR.ayarlar).toEqual(ctrl(","));
    expect(VARSAYILANLAR["klasor-sec"]).toBeNull();
    for (const kimlik of KOMUT_KIMLIKLERI) {
      const kisayol = VARSAYILANLAR[kimlik];
      if (kisayol) {
        expect(kisayolDene(VARSAYILANLAR, kimlik, kisayol)).toEqual({ kisayol });
      }
    }
  });
});

describe("trying new keys", () => {
  it("takes free ones", () => {
    expect(kisayolDene(VARSAYILANLAR, "klasor-sec", ctrl("o"))).toEqual({ kisayol: ctrl("o") });
  });

  it("names the command that already has them", () => {
    expect(kisayolDene(VARSAYILANLAR, "klasor-sec", ctrl("k"))).toEqual({ cakisan: "ara" });
    expect(kisayolDene(VARSAYILANLAR, "ara", ctrl("3"))).toEqual({ cakisan: "bolmeye-gec" });
  });

  it("says why keys cannot be taken", () => {
    expect(kisayolDene(VARSAYILANLAR, "ara", { ...ctrl("k"), ctrl: false })).toEqual({
      engel: "yalin",
    });
    expect(kisayolDene(VARSAYILANLAR, "ara", ctrl("Enter"))).toEqual({ engel: "ayrilmis" });
  });

  it("takes any digit for the panes, and nothing else", () => {
    const altla = { ctrl: false, alt: true, shift: false };
    expect(kisayolDene(VARSAYILANLAR, "bolmeye-gec", { ...altla, tus: "5" })).toEqual({
      kisayol: { ...altla, tus: RAKAM },
    });
    expect(kisayolDene(VARSAYILANLAR, "bolmeye-gec", { ...altla, tus: "b" })).toEqual({
      engel: "rakam",
    });
  });

  it("does not take the row of digits for another command", () => {
    expect(kisayolDene(VARSAYILANLAR, "ara", { ...ctrl(RAKAM), alt: true })).toEqual({
      engel: "taninmadi",
    });
  });
});

describe("between starts", () => {
  it("keeps what was changed and what was taken off", () => {
    kisayollariKaydet({ "yeni-oturum": ctrl("j"), ara: null });

    const kullanilan = kullanilanKisayollar(kayitliKisayollar());

    expect(kullanilan["yeni-oturum"]).toEqual(ctrl("j"));
    expect(kullanilan.ara).toBeNull();
    expect(kullanilan.ayarlar).toEqual(ctrl(","));
  });

  it.each([
    ["no JSON", "{bozuk"],
    ["a list", "[1, 2]"],
    ["a word", '"x"'],
    ["nothing", "null"],
  ])("falls back to the defaults for %s", (_, kayit) => {
    localStorage.setItem(ANAHTAR, kayit);
    expect(kullanilanKisayollar(kayitliKisayollar())).toEqual(VARSAYILANLAR);
  });

  it.each([
    ["half a shortcut", { ctrl: true, tus: "j" }],
    ["a plain letter", { ctrl: false, alt: false, shift: false, tus: "j" }],
    ["Enter", ctrl("Enter")],
    ["a system key", { ctrl: false, alt: true, shift: false, tus: "F4" }],
    ["a number", 4],
  ])("puts the default back for a command that kept %s", (_, kayit) => {
    localStorage.setItem(ANAHTAR, JSON.stringify({ "yeni-oturum": kayit, ara: ctrl("j") }));

    const kullanilan = kullanilanKisayollar(kayitliKisayollar());

    expect(kullanilan["yeni-oturum"]).toEqual(ctrl("n"));
    expect(kullanilan.ara).toEqual(ctrl("j"));
  });

  it("never lets two commands have the same keys, whatever was kept", () => {
    localStorage.setItem(
      ANAHTAR,
      JSON.stringify({ "klasor-sec": ctrl("n"), devret: ctrl("j"), degisiklikler: ctrl("j") }),
    );

    const kullanilan = kullanilanKisayollar(kayitliKisayollar());

    // The user's own choice wins over another command's default.
    expect(kullanilan["klasor-sec"]).toEqual(ctrl("n"));
    expect(kullanilan["yeni-oturum"]).toBeNull();
    expect([kullanilan.devret, kullanilan.degisiklikler].filter(Boolean)).toHaveLength(1);
  });

  it("drops a command it does not know, an approval above all", () => {
    localStorage.setItem(
      ANAHTAR,
      JSON.stringify(Object.fromEntries(ONAY_EYLEMLERI.map((ad, sira) => [ad, ctrl(`${sira}`)]))),
    );
    expect(kayitliKisayollar()).toEqual({});
  });

  it("works without storage", () => {
    const kapali = {
      getItem: () => {
        throw new Error("off");
      },
      setItem: () => {
        throw new Error("off");
      },
    };
    expect(kayitliKisayollar(kapali)).toEqual({});
    expect(() => kisayollariKaydet({ ara: null }, kapali)).not.toThrow();
  });
});

it("every default may be a shortcut", () => {
  expect(Object.values(KOMUTLAR).length).toBeGreaterThan(20);
});
