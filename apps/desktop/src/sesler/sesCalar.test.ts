import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HAZIR_SESLER } from "./sesAyari";
import { EN_UZUN_SANIYE, webSesCalar } from "./sesCalar";

/** What the browser's sound engine was asked to do. */
class SahteBaglam {
  state: AudioContextState = "suspended";
  currentTime = 5;
  destination = {};
  uyanir = true;
  kaynaklar: SahteKaynak[] = [];
  kazanclar: SahteKazanc[] = [];
  suspend = vi.fn(async () => {
    this.state = "suspended";
  });
  resume = vi.fn(async () => {
    if (!this.uyanir) {
      await new Promise(() => {});
    }
    this.state = "running";
  });
  createOscillator = () => this.#kaynak();
  createBufferSource = () => this.#kaynak();
  createGain = () => {
    const kazanc = new SahteKazanc();
    this.kazanclar.push(kazanc);
    return kazanc;
  };
  #kaynak() {
    const kaynak = new SahteKaynak();
    this.kaynaklar.push(kaynak);
    return kaynak;
  }
}

class SahteKaynak {
  frequency = { value: 0 };
  type = "";
  buffer: unknown = null;
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  connect = <T>(hedef: T): T => hedef;
}

class SahteKazanc {
  gain = {
    value: 1,
    tepe: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
  connect = <T>(hedef: T): T => hedef;
  disconnect = vi.fn();
}

let baglam: SahteBaglam;
let cozulecek: { sampleRate: number; length: number; numberOfChannels: number };

const calar = () =>
  webSesCalar({
    baglamAc: () => baglam as unknown as AudioContext,
    cozucuAc: () =>
      ({
        decodeAudioData: async () => ({
          ...cozulecek,
          getChannelData: () => new Float32Array(cozulecek.length),
        }),
        createBuffer: (kanal: number, uzunluk: number, hiz: number) => ({
          numberOfChannels: kanal,
          length: uzunluk,
          duration: uzunluk / hiz,
          copyToChannel: vi.fn(),
        }),
      }) as unknown as BaseAudioContext,
  });

beforeEach(() => {
  baglam = new SahteBaglam();
  cozulecek = { sampleRate: 100, length: 300, numberOfChannels: 1 };
});
afterEach(() => vi.useRealTimers());

describe("the ready-made sounds", () => {
  it.each(HAZIR_SESLER)("%s is made of tones, short and never too loud", async (ses) => {
    await expect(calar().cal(ses, 100)).resolves.toBe(true);

    expect(baglam.kaynaklar.length).toBeGreaterThan(1);
    for (const kaynak of baglam.kaynaklar) {
      expect(kaynak.start).toHaveBeenCalledOnce();
      expect(kaynak.stop.mock.lastCall?.[0]).toBeLessThan(baglam.currentTime + 1.5);
      expect(kaynak.frequency.value).toBeGreaterThan(100);
    }
    const [cikis, ...zarflar] = baglam.kazanclar;
    expect(cikis?.gain.value).toBe(1);
    const tepeler = zarflar.map(
      (zarf) => zarf.gain.exponentialRampToValueAtTime.mock.calls[0]?.[0] as number,
    );
    expect(tepeler.every((tepe) => tepe > 0 && tepe < 1)).toBe(true);
  });

  it("follow the loudness, and are silent at none", async () => {
    await calar().cal("kisa-can", 0);
    expect(baglam.kazanclar[0]?.gain.value).toBe(0);

    baglam = new SahteBaglam();
    await calar().cal("kisa-can", 50);
    expect(baglam.kazanclar[0]?.gain.value).toBe(0.25);
  });
});

describe("playing", () => {
  it("drops a sound the browser does not let out, instead of keeping it for later", async () => {
    vi.useFakeTimers();
    baglam.uyanir = false;
    const sonuc = calar().cal("yumusak", 60);
    await vi.advanceTimersByTimeAsync(1_000);

    await expect(sonuc).resolves.toBe(false);
    expect(baglam.kaynaklar).toEqual([]);
  });

  it("puts a new sound in the place of the one before", async () => {
    const c = calar();
    await c.cal("yumusak", 60);
    const oncekiler = [...baglam.kaynaklar];
    await c.cal("iki-vurus", 60);

    // Once for its own end, once more because it was cut short.
    expect(oncekiler.every((kaynak) => kaynak.stop.mock.calls.length === 2)).toBe(true);
  });

  it("makes only the last of two asked for at once", async () => {
    const c = calar();
    const [ilk, ikinci] = await Promise.all([c.cal("yumusak", 60), c.cal("iki-vurus", 60)]);
    expect([ilk, ikinci]).toEqual([false, true]);
    expect(baglam.kaynaklar).toHaveLength(2);
  });

  it("stays silent when it is told to while the sound is being readied", async () => {
    const c = calar();
    const sonuc = c.cal("yumusak", 60);
    c.sus();
    await expect(sonuc).resolves.toBe(false);
    expect(baglam.kaynaklar).toEqual([]);
  });

  it("lets go of the sound device at the end, and wakes it for the next", async () => {
    const c = calar();
    await c.cal("yumusak", 60);
    for (const kaynak of baglam.kaynaklar) {
      expect(baglam.suspend).not.toHaveBeenCalled();
      kaynak.onended?.();
    }
    expect(baglam.suspend).toHaveBeenCalledOnce();

    await expect(c.cal("yumusak", 60)).resolves.toBe(true);
    expect(baglam.resume).toHaveBeenCalledTimes(2);
  });
});

describe("a sound file", () => {
  const dosya = new Blob(["ses"]);

  it("is kept to its first seconds and two channels", async () => {
    cozulecek = { sampleRate: 100, length: 100 * 3_600, numberOfChannels: 6 };
    const tampon = await calar().coz(dosya);
    expect(tampon.length).toBe(EN_UZUN_SANIYE * 100);
    expect(tampon.numberOfChannels).toBe(2);
  });

  it("is kept whole when it is short", async () => {
    expect((await calar().coz(dosya)).length).toBe(300);
  });

  it("is broken when nothing is in it", async () => {
    cozulecek = { ...cozulecek, length: 0 };
    await expect(calar().coz(dosya)).rejects.toThrow();
  });

  it("is played as it is", async () => {
    const c = calar();
    const tampon = await c.coz(dosya);
    await expect(c.cal(tampon, 100)).resolves.toBe(true);
    expect(baglam.kaynaklar.map((kaynak) => kaynak.buffer)).toEqual([tampon]);
  });
});
