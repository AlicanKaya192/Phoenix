import { describe, expect, it } from "vitest";
import {
  camKontrasti,
  camTabani,
  EN_AZ_KONTRAST,
  piksellerinUclari,
  type Uclar,
} from "./okunurluk";
import { MANZARA_UCLARI, temaPaleti } from "./palet";

const SIYAH_BEYAZ: Uclar = { enKoyu: [0, 0, 0], enAcik: [255, 255, 255] };
const HEPSI = "hepsi";

/** Two decimals, cut off as the design's generator prints them. */
const kes = (oran: number) => Math.floor(oran * 100) / 100;

// The numbers come from the design's own generator (v6e.py `kontrast_tablosu`).
describe("the lowest cover that keeps the text readable", () => {
  it.each([
    ["phoenix", "kor-vadisi", 56],
    ["phoenix", "ogle-yaylasi", 72],
    ["koyu", "kor-vadisi", 58],
    ["koyu", "ogle-yaylasi", 75],
    ["acik", "kor-vadisi", 66],
    ["acik", "ogle-yaylasi", 68],
  ] as const)("is the design's in the %s theme over %s", (tema, manzara, taban) => {
    expect(camTabani(temaPaleti(tema), MANZARA_UCLARI[manzara], HEPSI)).toBe(taban);
  });

  it.each([
    ["phoenix", 72],
    ["koyu", 75],
    ["acik", 70],
  ] as const)("covers a picture with black and white in the %s theme", (tema, taban) => {
    expect(camTabani(temaPaleti(tema), SIYAH_BEYAZ, HEPSI)).toBe(taban);
  });

  it("is the first percent that is enough, not one that happens to be", () => {
    const palet = temaPaleti("phoenix");
    const taban = camTabani(palet, SIYAH_BEYAZ, HEPSI);

    expect(camKontrasti(palet, taban, SIYAH_BEYAZ, HEPSI).ikincil).toBeGreaterThanOrEqual(
      EN_AZ_KONTRAST,
    );
    expect(camKontrasti(palet, taban - 1, SIYAH_BEYAZ, HEPSI).ikincil).toBeLessThan(EN_AZ_KONTRAST);
  });
});

describe("the contrast at the hardest spot", () => {
  it.each([
    ["phoenix", 59, "kor-vadisi", 6.95, 4.85],
    ["phoenix", 72, "ogle-yaylasi", 6.61, 4.62],
    ["koyu", 61, "kor-vadisi", 6.9, 4.86],
    ["acik", 69, "kor-vadisi", 7.66, 4.9],
    ["acik", 68, "ogle-yaylasi", 7.18, 4.6],
  ] as const)("is the design's in the %s theme at %i%% over %s", (...satir) => {
    const [tema, ortu, manzara, ana, ikincil] = satir;
    const sonuc = camKontrasti(temaPaleti(tema), ortu, MANZARA_UCLARI[manzara], HEPSI);

    expect(kes(sonuc.ana)).toBe(ana);
    expect(kes(sonuc.ikincil)).toBe(ikincil);
  });

  it("leaves the chat out when only the sidebar is glass", () => {
    const palet = temaPaleti("phoenix");

    // The sidebar is darker and has no ember glow, so its text needs less cover.
    expect(camTabani(palet, SIYAH_BEYAZ, "kenar")).toBeLessThan(
      camTabani(palet, SIYAH_BEYAZ, HEPSI),
    );
  });
});

describe("the extremes of a picture", () => {
  const pikseller = (...renkler: number[][]) =>
    new Uint8ClampedArray(renkler.flatMap((renk) => [...renk, 255]));

  it("are found even when they are a single pixel", () => {
    const griler = Array.from({ length: 1000 }, () => [128, 128, 128]);

    expect(piksellerinUclari(pikseller(...griler, [255, 255, 255], [0, 0, 0]))).toEqual(
      SIYAH_BEYAZ,
    );
  });

  // Blurring red into green gives a colour darker than both; the bound must hold for it too.
  it("bound every mix of the picture's colours, not only the colours themselves", () => {
    expect(piksellerinUclari(pikseller([255, 0, 0], [0, 255, 0]))).toEqual({
      enKoyu: [0, 0, 0],
      enAcik: [255, 255, 0],
    });
  });

  it("are the colour itself for a plain picture", () => {
    expect(piksellerinUclari(pikseller([10, 20, 30]))).toEqual({
      enKoyu: [10, 20, 30],
      enAcik: [10, 20, 30],
    });
  });
});
