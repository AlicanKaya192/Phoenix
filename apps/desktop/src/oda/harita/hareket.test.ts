import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Hareket, hareketsiz, ilerlet, KareDongusu, type Sahne, yolda } from "./hareket";

describe("the motion between the wheel and the fan", () => {
  const ADIM_SN = 1 / 60;
  const HEDEF = { acik: true, panel: false };
  const DURAN: Hareket = { tau: 0, panel: 0, egim: 0, sapma: 0, zaman: 0 };

  it("opens in under a second and then rests", () => {
    let hareket = DURAN;
    let kare = 0;
    while (yolda(hareket, HEDEF, { egim: 0, sapma: 0 })) {
      hareket = adim(hareket, HEDEF);
      kare += 1;
    }
    expect(hareket.tau).toBe(1);
    expect(kare * ADIM_SN).toBeGreaterThan(0.5);
    expect(kare * ADIM_SN).toBeLessThan(1);
  });

  it("turns back from where it is when it is interrupted", () => {
    let hareket = DURAN;
    for (let kare = 0; kare < 20; kare += 1) {
      hareket = adim(hareket, HEDEF);
    }
    const yariYol = hareket.tau;
    expect(yariYol).toBeGreaterThan(0.2);
    expect(yariYol).toBeLessThan(0.8);

    const donen = adim(hareket, { acik: false, panel: false });
    expect(donen.tau).toBeLessThan(yariYol);
    expect(yariYol - donen.tau).toBeLessThan(0.05);
  });

  it("is over at once when motion is off, and nothing stays tilted", () => {
    const egik = { ...DURAN, tau: 0.4, egim: 3, sapma: 5, zaman: 7 };
    expect(hareketsiz(egik, { acik: true, panel: true })).toEqual({
      tau: 1,
      panel: 1,
      egim: 0,
      sapma: 0,
      zaman: 7,
    });
  });

  function adim(hareket: Hareket, hedef: typeof HEDEF): Hareket {
    return ilerlet(hareket, hedef, { egim: 0, sapma: 0 }, ADIM_SN);
  }
});

describe("the frame loop", () => {
  let gizli = false;
  let sahne: { [K in keyof Sahne]: ReturnType<typeof vi.fn> };
  let dongu: KareDongusu;
  const kareSayisi = () => sahne.ciz.mock.calls.length;
  const gecenKare = (ms: number) => {
    const once = kareSayisi();
    vi.advanceTimersByTime(ms);
    return kareSayisi() - once;
  };

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "setTimeout",
        "clearTimeout",
        "performance",
      ],
    });
    gizli = false;
    vi.spyOn(document, "hidden", "get").mockImplementation(() => gizli);
    sahne = {
      ciz: vi.fn(),
      hareketKapali: vi.fn(() => false),
      gecisVar: vi.fn(() => false),
      canli: vi.fn(() => false),
    };
    dongu = new KareDongusu(sahne as unknown as Sahne);
  });

  afterEach(() => {
    dongu.kapat();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function gorunurluk(yeni: boolean) {
    gizli = !yeni;
    document.dispatchEvent(new Event("visibilitychange"));
  }

  it("runs at full speed after the user touches it and stops when nothing moves", () => {
    dongu.dokun();

    expect(gecenKare(1_000)).toBeGreaterThan(50);
    gecenKare(3_000);
    expect(gecenKare(60_000)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("slows down while agents work and nobody touches it", () => {
    sahne.canli.mockReturnValue(true);
    dongu.dokun();
    gecenKare(4_000);

    const saniyede = gecenKare(10_000) / 10;
    expect(saniyede).toBeGreaterThan(5);
    expect(saniyede).toBeLessThan(13);
  });

  it("finishes a change of view at full speed", () => {
    sahne.gecisVar.mockReturnValue(true);
    dongu.dokun();
    gecenKare(5_000);

    expect(gecenKare(1_000)).toBeGreaterThan(50);
  });

  it("asks for no frame and no timer while the window is hidden", () => {
    sahne.canli.mockReturnValue(true);
    sahne.gecisVar.mockReturnValue(true);
    dongu.dokun();
    gecenKare(100);

    gorunurluk(false);
    expect(vi.getTimerCount()).toBe(0);
    dongu.dokun();
    expect(gecenKare(60_000)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    gorunurluk(true);
    expect(gecenKare(1_000)).toBeGreaterThan(50);
  });

  it("draws one frame per request while motion is off", () => {
    sahne.canli.mockReturnValue(true);
    sahne.hareketKapali.mockReturnValue(true);
    dongu.dokun();

    expect(gecenKare(60_000)).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
    dongu.dokun();
    expect(gecenKare(60_000)).toBe(1);
  });

  it("draws once more for new content without going to full speed", () => {
    sahne.canli.mockReturnValue(true);
    dongu.dokun();
    gecenKare(4_000);

    const sakin = gecenKare(2_000);
    for (let i = 0; i < 4; i += 1) {
      dongu.iste();
    }
    expect(gecenKare(2_000)).toBeLessThanOrEqual(sakin + 2);
    sahne.canli.mockReturnValue(false);
    gecenKare(200);
    dongu.iste();
    expect(gecenKare(2_000)).toBe(1);
  });

  it("does not count the time it stood still as motion", () => {
    dongu.dokun();
    gecenKare(10_000);
    dongu.dokun();
    gecenKare(100);

    for (const [gecen] of sahne.ciz.mock.calls) {
      expect(gecen).toBeLessThanOrEqual(0.1);
    }
  });

  it("asks for nothing once it is closed", () => {
    sahne.canli.mockReturnValue(true);
    dongu.dokun();
    gecenKare(100);
    dongu.kapat();

    expect(vi.getTimerCount()).toBe(0);
    gorunurluk(true);
    dongu.dokun();
    expect(gecenKare(1_000)).toBe(0);
  });
});
