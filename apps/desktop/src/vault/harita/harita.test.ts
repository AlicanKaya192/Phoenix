import { describe, expect, it } from "vitest";
import type { VaultNoteEntry } from "../../protokol/uretilen/VaultNoteEntry";
import tokens from "../../tema/tokens.css?raw";
import { ornekHarita } from "../ornekVault";
import { beyniKur } from "./beyin/beyin";
import { BEYIN_SATIRLARI } from "./beyin/beyinCizici";
import { BEYIN_VERISI } from "./beyin/beyinVerisi";
import { SATIR_BOYLARI } from "./cizici";
import { type EtiketIstegi, etiketleriKoy, kesisir } from "./etiket";
import { gunYazisi } from "./gunYazisi";
import { BAKIS, Kamera, sigdir } from "./kamera";
import { rengiCoz, TON_SAYISI, type VaultRenkleri } from "./renkler";
import { Taneler } from "./taneler";
import { EN_COK_KUME, haritaVerisi } from "./veri";
import { yerlestir } from "./yerlesim";

const SIMDI = new Date(2026, 11, 22, 12);
const GUN_MS = 86_400_000;

const not = (path: string, gun = 0, links: string[] = []): VaultNoteEntry => ({
  path,
  modified_at_ms: SIMDI.getTime() - gun * GUN_MS,
  links,
});

const kumeAdlari = (yollar: string[]) =>
  haritaVerisi(
    yollar.map((yol) => not(yol)),
    SIMDI,
  ).kumeler.map(({ klasor }) => klasor);

describe("the groups", () => {
  it("are the folders that tell the notes apart", () => {
    expect(kumeAdlari(["a/1.md", "a/2.md", "b/3.md"])).toEqual(["a", "b"]);
    // Everything lies in one folder, so the ones inside it are looked at.
    expect(kumeAdlari(["p/a/1.md", "p/a/2.md", "p/b/3.md"])).toEqual(["p/a", "p/b"]);
    expect(kumeAdlari(["1.md", "2.md"])).toEqual([""]);
  });

  it("put the best linked one in the middle and the rest by size", () => {
    const veri = haritaVerisi(
      [
        not("buyuk/1.md"),
        not("buyuk/2.md"),
        not("buyuk/3.md"),
        not("orta/1.md", 0, ["bagli/1.md"]),
        not("orta/2.md", 0, ["bagli/1.md"]),
        not("bagli/1.md"),
      ],
      SIMDI,
    );
    expect(veri.kumeler[0]?.klasor).not.toBe("buyuk");
    expect(veri.bagSayisi).toBe(2);
  });

  it("never need more tones than there are; the smallest share the last one", () => {
    const yollar = Array.from({ length: 30 }, (_, i) =>
      Array.from({ length: 30 - i }, (_, j) => `k${i}/${j}.md`),
    ).flat();
    const { kumeler } = haritaVerisi(
      yollar.map((yol) => not(yol)),
      SIMDI,
    );

    expect(EN_COK_KUME).toBe(TON_SAYISI);
    expect(kumeler).toHaveLength(EN_COK_KUME);
    expect(kumeler.filter(({ klasor }) => klasor === null)).toHaveLength(1);
    expect(kumeler.flatMap(({ notlar }) => notlar)).toHaveLength(yollar.length);
  });

  it("count a link once, whichever note it is written in, and none to itself", () => {
    const veri = haritaVerisi(
      [not("a.md", 0, ["b.md", "a.md", "yok.md"]), not("b.md", 0, ["a.md"])],
      SIMDI,
    );

    expect(veri.baglar).toEqual([[1], [0]]);
    expect(veri.bagSayisi).toBe(1);
  });

  it("glow by age, and a clock that is behind makes nothing newer than today", () => {
    const veri = haritaVerisi([not("a.md", -2), not("b.md", 5), not("c.md", 200)], SIMDI);

    expect(veri.gun).toEqual([0, 5, 200]);
    expect(veri.isi[0]).toBe(1);
    expect(veri.isi[1]).toBeGreaterThan(veri.isi[2] ?? 1);
  });
});

const VERILER = [1, 2, 3, 40, 600].map((sayi) =>
  sayi < 40
    ? haritaVerisi(
        Array.from({ length: sayi }, (_, i) => not(`${i}.md`)),
        SIMDI,
      )
    : haritaVerisi(ornekHarita(sayi), SIMDI),
);

describe("the ring", () => {
  it("gives every note a place, the same one every time", () => {
    for (const veri of VERILER) {
      const { yerler, isaretler } = yerlestir(veri);
      expect(yerler).toHaveLength(veri.yollar.length * 3);
      expect([...yerler].every(Number.isFinite)).toBe(true);
      expect(isaretler).toHaveLength(veri.kumeler.length);
      expect(yerlestir(veri).yerler).toEqual(yerler);
    }
  });

  it.each([
    [860, 780],
    [660, 460],
    [738, 280],
  ])("fits a page of %i by %i, turned to either side", (w, h) => {
    for (const veri of VERILER) {
      const yer = yerlestir(veri);
      const { egim, aralik } = BAKIS;
      for (const sapma of [-aralik, 0, aralik]) {
        const kamera = new Kamera(sigdir(yer, sapma, egim, w, h), w, h);
        for (let i = 0; i < veri.yollar.length; i++) {
          const [x = 0, y = 0, z = 0] = yer.yerler.subarray(i * 3, i * 3 + 3);
          const nokta = kamera.gor(x, y, z);
          expect(nokta.x).toBeGreaterThanOrEqual(0);
          expect(nokta.x).toBeLessThanOrEqual(w);
          expect(nokta.y).toBeGreaterThanOrEqual(0);
          expect(nokta.y).toBeLessThanOrEqual(h);
        }
      }
    }
  });
});

describe("the numbers for the graphics card", () => {
  const renkler: VaultRenkleri = {
    isil: true,
    acik: false,
    soluk: 0.16,
    tonlar: Array.from({ length: TON_SAYISI }, () => [1, 0.5, 0]),
    kul: [0.4, 0.4, 0.4],
    ak: [1, 1, 1],
    zemin: [0, 0, 0],
    cizgi: [0.5, 0.5, 0.5],
    vurgu: [1, 0.4, 0],
    isin: [1, 0.9, 0.7],
    beyin: { acik: [0.5, 0.8, 1], koyu: [0, 0.2, 0.4], isik: [1, 1, 1] },
  };
  const veri = haritaVerisi(ornekHarita(600), SIMDI);
  const taneler = new Taneler(veri, renkler);

  it("come in rows as long as the shaders read them", () => {
    for (const [okunan, yazilan] of Object.values(SATIR_BOYLARI)) {
      expect(okunan).toBe(yazilan);
    }
    expect(taneler.notlar).toHaveLength(taneler.sayi * SATIR_BOYLARI.tane[1]);
  });

  it("place a note on the page where the shader draws it", () => {
    const [w, h] = [860, 780];
    const yer = taneler.yerlesim;
    const kamera = new Kamera(sigdir(yer, 0.1, 0.8, w, h), w, h);
    const [x, y, z] = taneler.yer(17);
    const m = kamera.matris;
    const carp = (i: number) =>
      (m[i] ?? 0) * x + (m[i + 4] ?? 0) * y + (m[i + 8] ?? 0) * z + (m[i + 12] ?? 0);
    const nokta = taneler.ekranda(17, kamera);

    expect(nokta.x).toBeCloseTo(((carp(0) / carp(3)) * 0.5 + 0.5) * w, 3);
    expect(nokta.y).toBeCloseTo((0.5 - (carp(1) / carp(3)) * 0.5) * h, 3);
  });

  it("let sparks rise only from what changed today", () => {
    const bugun = veri.gun.filter((gun) => gun === 0).length;
    expect(bugun).toBeGreaterThan(0);
    expect(taneler.kivilcimSayisi).toBe(bugun * 3);
  });
});

describe("the brain in the ring", () => {
  const beyin = beyniKur(BEYIN_VERISI);

  it("comes in rows as long as the shaders read them", () => {
    for (const [okunan, yazilan] of Object.values(BEYIN_SATIRLARI)) {
      expect(okunan).toBe(yazilan);
    }
  });

  it("is made of closed surfaces that face outwards", () => {
    expect(beyin.parcalar).toHaveLength(5);
    for (const { uclar, ucgenler } of beyin.parcalar) {
      const boy = BEYIN_SATIRLARI.kabuk[1];
      const al = (uc: number, e: number) => uclar[uc * boy + e] ?? 0;
      let hacim = 0;
      for (let i = 0; i < ucgenler.length; i += 3) {
        const [a = 0, b = 0, c = 0] = ucgenler.subarray(i, i + 3);
        hacim +=
          (al(a, 0) * (al(b, 1) * al(c, 2) - al(b, 2) * al(c, 1)) +
            al(a, 1) * (al(b, 2) * al(c, 0) - al(b, 0) * al(c, 2)) +
            al(a, 2) * (al(b, 0) * al(c, 1) - al(b, 1) * al(c, 0))) /
          6;
      }
      // A surface with a wrong triangle order would come out hollow, or inside out.
      expect(hacim).toBeGreaterThan(0.01);
      expect(uclar.every(Number.isFinite)).toBe(true);
    }
  });

  it("has neurons in it, each told something by another", () => {
    const boy = BEYIN_SATIRLARI.noron[1];
    const vuru = BEYIN_SATIRLARI.vuru[1];
    const gelen = new Set(
      Array.from({ length: beyin.vurular.length / vuru }, (_, i) => beyin.vurular[i * vuru + 9]),
    );
    const fazlar = Array.from(
      { length: beyin.noronlar.length / boy },
      (_, i) => beyin.noronlar[i * boy + 4],
    );
    expect(fazlar.length).toBeGreaterThan(120);
    expect(fazlar.filter((faz) => gelen.has(faz)).length).toBeGreaterThan(fazlar.length * 0.7);
  });
});

describe("the names", () => {
  const alan = { sol: 0, ust: 0, sag: 400, alt: 300 };
  const istek = (kimlik: string, x: number, oncelik: number): EtiketIstegi => ({
    kimlik,
    w: 80,
    h: 20,
    oncelik,
    adaylar: [{ x, y: 150, yonX: 0, yonY: -1 }],
  });

  it("cover neither each other nor what stands on the scene", () => {
    const engel = { x: 200, y: 122, w: 90, h: 24 };
    const istekler = Array.from({ length: 12 }, (_, i) => istek(`${i}`, 150 + i * 8, i));
    const konanlar = [...etiketleriKoy(istekler, alan, [engel], new Map()).values()];

    expect(konanlar.length).toBeGreaterThan(1);
    for (const [sira, kutu] of konanlar.entries()) {
      expect(kesisir(kutu, engel)).toBe(false);
      expect(konanlar.slice(sira + 1).some((oteki) => kesisir(kutu, oteki))).toBe(false);
    }
  });

  it("keep their place while it is free, so that they do not jump", () => {
    const [ilk] = etiketleriKoy([istek("a", 200, 1)], alan, [], new Map([["a", 5]])).values();
    expect(ilk?.yuva).toBe(5);
  });

  it("leave out the least important when there is no room", () => {
    const dar = { sol: 150, ust: 100, sag: 250, alt: 160 };
    const konanlar = etiketleriKoy([istek("az", 200, 1), istek("cok", 200, 9)], dar, [], new Map());
    expect(konanlar.has("cok")).toBe(true);
    expect(konanlar.has("az")).toBe(false);
  });
});

describe("the theme's tones", () => {
  it("are read from the page's tokens", () => {
    expect(rengiCoz(" #ff8000 ")).toEqual([1, 128 / 255, 0]);
    expect(rengiCoz("")).toEqual([0.5, 0.5, 0.5]);
  });

  it.each(["phoenix", "koyu", "acik"])("are all there in the %s theme", (tema) => {
    const blok = tokens.split(`[data-tema="${tema}"] {`)[1]?.split("\n}")[0] ?? "";
    const adlar = [
      "kul",
      "ak",
      "isin",
      "beyin",
      "beyin-koyu",
      "beyin-isik",
      ...Array.from({ length: TON_SAYISI }, (_, i) => `ton-${i + 1}`),
    ];
    for (const ad of adlar) {
      expect(blok).toMatch(new RegExp(`--vault-${ad}: #[0-9a-f]{6};`));
    }
  });
});

it("writes how long ago a day was as people say it", () => {
  expect([0, 1, 5, 30, 61, 800].map((gun) => gunYazisi(gun, "tr"))).toEqual([
    "bugün",
    "dün",
    "5 gün önce",
    "30 gün önce",
    "2 ay önce",
    "2 yıl önce",
  ]);
});
