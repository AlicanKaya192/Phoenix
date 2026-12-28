import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VaultNoteEntry } from "../../protokol/uretilen/VaultNoteEntry";
import { DuzSahne } from "./duzSahne";
import type { SahneGirdisi, SahneOgeleri } from "./sahne";
import { haritaVerisi } from "./veri";

const SIMDI = new Date(2026, 11, 28, 12);
const not = (path: string, links: string[] = []): VaultNoteEntry => ({
  path,
  modified_at_ms: SIMDI.getTime(),
  links,
});
const VERI = haritaVerisi(
  [not("A/1.md", ["B/2.md"]), not("A/alt/3.md"), not("B/2.md"), not("B/4.md")],
  SIMDI,
);

/** Remembers what was written on the canvas, and does nothing else. */
function sahteTuval() {
  const yazilan: string[] = [];
  const yerleri: { metin: string; x: number; y: number }[] = [];
  /** The glow around each note and the note itself, one after the other. */
  const resimler: { x: number; y: number; r: number }[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (hedef, ad: string) => {
      if (ad === "measureText") {
        return (metin: string) => ({ width: metin.length * 6 });
      }
      if (ad === "fillText") {
        return (metin: string, x: number, y: number) => {
          yazilan.push(metin);
          yerleri.push({ metin, x, y });
        };
      }
      if (ad === "drawImage") {
        return (_: unknown, sol: number, ust: number, en: number) =>
          resimler.push({ x: sol + en / 2, y: ust + en / 2, r: en / 2 });
      }
      if (ad.endsWith("Gradient")) {
        return () => ({ addColorStop: () => {} });
      }
      return hedef[ad] ?? (() => {});
    },
    set: (hedef, ad: string, deger) => {
      hedef[ad] = deger;
      return true;
    },
  });
  return { ctx, yazilan, yerleri, resimler };
}

describe("the flat views", () => {
  const olaylar = { onSec: vi.fn(), onAc: vi.fn(), onKume: vi.fn(), onSigmayan: vi.fn() };
  const { ctx, yazilan, yerleri, resimler } = sahteTuval();
  let ogeler: SahneOgeleri;
  let sahne: DuzSahne | null = null;
  const girdi = (ek: Partial<SahneGirdisi> = {}): SahneGirdisi => ({
    veri: VERI,
    gorunum: "kume",
    secili: null,
    odak: null,
    eslesenler: null,
    // Nothing is on its way then: every frame shows how it ends.
    hareketKapali: true,
    ipucu: (bu) => VERI.adlar[bu] ?? "",
    klasorAdi: (kume, yol) => yol ?? `${kume}`,
    ...ek,
  });
  const kur = (ek: Partial<SahneGirdisi> = {}) => {
    sahne = new DuzSahne(ogeler, girdi(ek), olaylar);
    vi.advanceTimersByTime(50);
    return sahne;
  };
  const fare = (tur: string, x: number, y: number) =>
    ogeler.sahne.dispatchEvent(
      new MouseEvent(tur, { bubbles: true, button: 0, clientX: x, clientY: y }),
    );
  const tikla = (x: number, y: number) => {
    fare("pointerdown", x, y);
    fare("pointerup", x, y);
  };
  /** Every place of the page, coarse enough to be quick. */
  const tara = (is: (x: number, y: number) => boolean): [number, number] => {
    for (let y = 40; y < 600; y += 6) {
      for (let x = 20; x < 840; x += 6) {
        if (is(x, y)) {
          return [x, y];
        }
      }
    }
    throw new Error("it is nowhere on the page");
  };
  const ipucu = () => ogeler.etiketler.querySelector(".vh-ipucu:not(.yok)")?.textContent;
  const notunYeri = (ad: string) =>
    tara((x, y) => {
      fare("pointermove", x, y);
      vi.advanceTimersByTime(20);
      return ipucu() === ad;
    });

  beforeEach(() => {
    vi.useFakeTimers();
    // The test page cannot draw.
    vi.stubGlobal(
      "Path2D",
      class {
        moveTo() {}
        lineTo() {}
      },
    );
    for (const olay of Object.values(olaylar)) {
      olay.mockClear();
    }
    yazilan.length = 0;
    yerleri.length = 0;
    resimler.length = 0;
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      ctx as unknown as ReturnType<HTMLCanvasElement["getContext"]>,
    );
    ogeler = {
      sahne: document.createElement("section"),
      tuval: document.createElement("canvas"),
      ustTuval: document.createElement("canvas"),
      etiketler: document.createElement("div"),
    };
    // The test page knows no pointer that could be held.
    ogeler.sahne.setPointerCapture = () => {};
    document.body.append(ogeler.sahne);
    ogeler.sahne.append(ogeler.etiketler);
  });
  afterEach(() => {
    sahne?.kapat();
    ogeler.sahne.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("write the folders on their balloons and the notes under their dots", () => {
    kur();
    for (const ad of ["A", "A/alt", "B", "1", "2", "3", "4"]) {
      expect(yazilan).toContain(ad);
    }
  });

  it("write no name over the dot of another note", () => {
    const cok = Array.from({ length: 60 }, (_, sira) =>
      not(`Kalabalık/Uzunadlı Uzunadlı${sira}.md`),
    );
    kur({ veri: haritaVerisi(cok, SIMDI) });
    const adlar = yerleri.filter(({ metin }) => metin.startsWith("Uzunadl"));
    const noktalar = resimler.slice(-2 * cok.length).filter((_, sira) => sira % 2 === 1);
    expect(adlar.length).toBeGreaterThan(5);
    for (const { metin, x, y } of adlar) {
      const ustunde = noktalar.filter(
        (nokta) =>
          Math.abs(nokta.x - x) < metin.length * 3 + nokta.r &&
          nokta.y + nokta.r > y &&
          nokta.y - nokta.r < y + 10,
      );
      expect(ustunde).toEqual([]);
    }
  });

  const sonYerler = () => resimler.slice(-2 * VERI.yollar.length);

  it.each(["kume", "duzlem"] as const)("keep moving by themselves as %s", (gorunum) => {
    kur({ gorunum, hareketKapali: false });
    vi.advanceTimersByTime(20_000);
    const once = sonYerler();
    vi.advanceTimersByTime(1_000);
    expect(sonYerler()).not.toEqual(once);
    // Nothing leaves its place: it floats around it.
    sonYerler().forEach(({ x, y }, sira) => {
      expect(Math.hypot(x - (once[sira]?.x ?? 0), y - (once[sira]?.y ?? 0))).toBeLessThan(60);
    });
  });

  it.each(["kume", "duzlem"] as const)("stand still as %s when motion is off", (gorunum) => {
    kur({ gorunum });
    const once = resimler.length;
    vi.advanceTimersByTime(5_000);
    expect(resimler).toHaveLength(once);
  });

  it("choose a note that is pressed, and open one that is pressed twice", () => {
    kur();
    const [x, y] = notunYeri("4");
    tikla(x, y);
    expect(olaylar.onSec).toHaveBeenLastCalledWith(VERI.adlar.indexOf("4"));
    fare("dblclick", x, y);
    expect(olaylar.onAc).toHaveBeenLastCalledWith(VERI.adlar.indexOf("4"));
  });

  it("go into a balloon that is pressed, and out again when it is pressed once more", () => {
    const sahne = kur();
    const [x, y] = notunYeri("4");
    // Beside the dot, but still in the balloon.
    tikla(x + 40, y + 40);
    const kume = VERI.kumeler.findIndex(({ klasor }) => klasor === "B");
    expect(olaylar.onKume).toHaveBeenLastCalledWith(kume);
    sahne.guncelle(girdi({ odak: kume }), olaylar);
    vi.advanceTimersByTime(50);
    const [ix, iy] = notunYeri("4");
    tikla(ix + 50, iy + 50);
    expect(olaylar.onKume).toHaveBeenLastCalledWith(null);
  });

  it("let a note of the graph be pulled without choosing it", () => {
    kur({ gorunum: "duzlem" });
    const [x, y] = notunYeri("1");
    fare("pointerdown", x, y);
    fare("pointermove", x + 90, y + 10);
    fare("pointerup", x + 90, y + 10);
    expect(olaylar.onSec).not.toHaveBeenCalled();
  });

  it("lead with the arrows to a linked note first", () => {
    const sahne = kur({ gorunum: "duzlem", secili: VERI.adlar.indexOf("1") });
    const gidilen = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].map(([x = 0, y = 0]) => sahne.komsu(x, y));
    expect(gidilen).toContain(VERI.adlar.indexOf("2"));
  });

  it("keep the graph where it is when the notes are only looked at again", () => {
    const sahne = kur({ gorunum: "duzlem" });
    const once = notunYeri("3");
    const yeniden = haritaVerisi(
      [not("A/1.md", ["B/2.md"]), not("A/alt/3.md"), not("B/2.md"), not("B/4.md")],
      SIMDI,
    );
    sahne.guncelle(girdi({ gorunum: "duzlem", veri: yeniden }), olaylar);
    vi.advanceTimersByTime(50);
    expect(notunYeri("3")).toEqual(once);
  });
});
