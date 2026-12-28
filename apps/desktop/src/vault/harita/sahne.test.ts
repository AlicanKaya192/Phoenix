import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VaultNoteEntry } from "../../protokol/uretilen/VaultNoteEntry";
import { type SahneGirdisi, type SahneOgeleri, VaultSahnesi } from "./sahne";
import { haritaVerisi } from "./veri";
import { yerlestir } from "./yerlesim";

const SIMDI = new Date(2026, 11, 28, 12);
const GUN_MS = 86_400_000;
const not = (path: string, gun = 0): VaultNoteEntry => ({
  path,
  modified_at_ms: SIMDI.getTime() - gun * GUN_MS,
  links: [],
});
const AZ = [not("Fikirler/oyun.md"), not("Sohbetler/ev.md", 3), not("Sohbetler/eski.md", 90)];

describe("the names around the brain", () => {
  const olaylar = { onSec: vi.fn(), onAc: vi.fn(), onKume: vi.fn(), onSigmayan: vi.fn() };
  let ogeler: SahneOgeleri;
  let sahne: VaultSahnesi | null = null;
  const kur = (notlar: VaultNoteEntry[], ek: Partial<SahneGirdisi> = {}) => {
    const veri = haritaVerisi(notlar, SIMDI);
    const girdi: SahneGirdisi = {
      veri,
      gorunum: "halka",
      secili: null,
      odak: null,
      eslesenler: null,
      hareketKapali: true,
      ipucu: (bu) => veri.adlar[bu] ?? "",
      klasorAdi: (kume) => veri.kumeler[kume]?.klasor ?? "",
      ...ek,
    };
    sahne = new VaultSahnesi(ogeler, girdi, olaylar);
    sahne.guncelle(girdi, olaylar);
    vi.advanceTimersByTime(50);
    return veri;
  };
  const adlar = () => [...ogeler.etiketler.querySelectorAll<HTMLElement>(".vh-ad:not(.yok)")];
  const adi = (metin: string) => adlar().find((oge) => oge.textContent?.startsWith(metin));
  const bas = (oge: Element, kayma = 0) => {
    for (const [tur, x] of [
      ["pointerdown", 5],
      ["pointermove", 5 + kayma],
      ["pointerup", 5 + kayma],
    ] as const) {
      oge.dispatchEvent(new MouseEvent(tur, { bubbles: true, button: 0, clientX: x, clientY: 5 }));
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
    for (const olay of Object.values(olaylar)) {
      olay.mockClear();
    }
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    ogeler = {
      sahne: document.createElement("section"),
      tuval: document.createElement("canvas"),
      ustTuval: document.createElement("canvas"),
      etiketler: document.createElement("div"),
    };
    ogeler.sahne.setPointerCapture = () => {};
    document.body.append(ogeler.sahne);
    ogeler.sahne.append(ogeler.etiketler);
  });
  afterEach(() => {
    sahne?.kapat();
    ogeler.sahne.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("say what each note is called and which folder it is in", () => {
    kur(AZ);
    expect(
      adlar()
        .map((oge) => [...oge.children].map((parca) => parca.textContent))
        .sort(),
    ).toEqual([
      ["eski", "Sohbetler"],
      ["ev", "Sohbetler"],
      ["oyun", "Fikirler"],
    ]);
  });

  it("open the note when they are pressed, but not when the ring is turned by them", () => {
    const veri = kur(AZ);
    bas(adi("ev") as HTMLElement, 40);
    expect(olaylar.onAc).not.toHaveBeenCalled();
    bas(adi("ev") as HTMLElement);
    expect(olaylar.onAc).toHaveBeenLastCalledWith(veri.adlar.indexOf("ev"));
    expect(olaylar.onSec).not.toHaveBeenCalled();
  });

  it("are those of the newest notes where there are many, and of one folder in it", () => {
    const cok = Array.from({ length: 200 }, (_, i) => not(`${i % 2 ? "A" : "B"}/n${i}.md`, i));
    const veri = kur(cok);
    expect(adlar().length).toBeGreaterThan(4);
    expect(adlar().length).toBeLessThanOrEqual(16);
    for (const oge of adlar()) {
      expect(veri.gun[Number(oge.dataset.not)]).toBeLessThan(16);
    }
    sahne?.kapat();
    expect(ogeler.etiketler.children).toHaveLength(0);

    const odak = veri.kumeler.findIndex(({ klasor }) => klasor === "A");
    kur(cok, { odak });
    expect(new Set(adlar().map((oge) => oge.lastChild?.textContent))).toEqual(new Set(["A"]));
  });

  it("leave the room of the brain to it, which stays well inside the innermost circle", () => {
    const { beyin, yaricap } = yerlestir(haritaVerisi(AZ, SIMDI));
    expect(beyin.yaricap / (yaricap / 1.1)).toBeCloseTo(0.23);
  });
});
