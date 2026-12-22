/** WCAG 2.2 AA for text of normal size. */
export const EN_AZ_KONTRAST = 4.5;
export const TAM_ORTU = 100;

/** Red, green and blue, 0 to 255. */
export type Renk = readonly [number, number, number];

/** A theme's colours that decide how text reads on glass. */
export interface Palet {
  bg: Renk;
  side: Renk;
  fg: Renk;
  muted: Renk;
  /** The glow at the bottom of the chat, at its strongest; only the Phoenix theme has one. */
  parilti: { renk: Renk; oran: number } | null;
}

/**
 * The darkest and the lightest a picture can get, channel by channel. Every mix of
 * its colours, and so every blur of it, lies between the two.
 */
export interface Uclar {
  enKoyu: Renk;
  enAcik: Renk;
}

/** Which parts are glass: the sidebar alone, or the chat too. */
export type CamYeri = "hepsi" | "kenar";

export interface Kontrastlar {
  ana: number;
  ikincil: number;
}

/** How far the secondary text moves to the main one on glass; `--cam-ikincil` does the same. */
const IKINCIL_PAYI = 0.5;

const KANALLAR = [0, 1, 2] as const;

function parlaklik(renk: Renk): number {
  const [r, g, b] = kanallar(renk, (kanal) => {
    const v = kanal / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function kanallar(renk: Renk, islem: (kanal: number, sira: 0 | 1 | 2) => number): Renk {
  return [islem(renk[0], 0), islem(renk[1], 1), islem(renk[2], 2)];
}

/** `oran` of the upper colour over the lower one, as the browser composes them. */
function karistir(ust: Renk, alt: Renk, oran: number): Renk {
  return kanallar(ust, (kanal, sira) => kanal * oran + alt[sira] * (1 - oran));
}

export function kontrast(a: Renk, b: Renk): number {
  const [koyu, acik] = [parlaklik(a), parlaklik(b)].sort((x, y) => x - y) as [number, number];
  return (acik + 0.05) / (koyu + 0.05);
}

/** Every colour that can lie behind the text at one cover, at its worst. */
function zeminler(palet: Palet, ortu: number, uclar: Uclar, yer: CamYeri): Renk[] {
  const arkalar = [uclar.enKoyu, uclar.enAcik];
  const ustunde = (panel: Renk) => arkalar.map((arka) => karistir(panel, arka, ortu / TAM_ORTU));
  const kenar = ustunde(palet.side);
  if (yer === "kenar") {
    return kenar;
  }
  const sohbet = ustunde(palet.bg);
  const { parilti } = palet;
  const parlayan = parilti
    ? sohbet.map((zemin) => karistir(parilti.renk, zemin, parilti.oran))
    : [];
  return [...kenar, ...sohbet, ...parlayan];
}

/** The contrast of the main and the secondary text at the picture's hardest spot; blur is not counted on. */
export function camKontrasti(palet: Palet, ortu: number, uclar: Uclar, yer: CamYeri): Kontrastlar {
  const arkalar = zeminler(palet, ortu, uclar, yer);
  const enKotu = (yazi: Renk) => Math.min(...arkalar.map((arka) => kontrast(yazi, arka)));
  return {
    ana: enKotu(palet.fg),
    ikincil: enKotu(karistir(palet.fg, palet.muted, IKINCIL_PAYI)),
  };
}

/** The thinnest cover, in whole percent, that keeps both texts readable. */
export function camTabani(palet: Palet, uclar: Uclar, yer: CamYeri): number {
  for (let ortu = 0; ortu < TAM_ORTU; ortu += 1) {
    const { ana, ikincil } = camKontrasti(palet, ortu, uclar, yer);
    if (Math.min(ana, ikincil) >= EN_AZ_KONTRAST) {
      return ortu;
    }
  }
  return TAM_ORTU;
}

export function renklerinUclari(renkler: readonly Renk[]): Uclar {
  const uc = (sec: (...kanallar: number[]) => number): Renk => [
    sec(...renkler.map((renk) => renk[0])),
    sec(...renkler.map((renk) => renk[1])),
    sec(...renkler.map((renk) => renk[2])),
  ];
  return { enKoyu: uc(Math.min), enAcik: uc(Math.max) };
}

/** The extremes of raw RGBA pixels, whose alpha must already be flattened. */
export function piksellerinUclari(pikseller: Uint8ClampedArray): Uclar {
  const enKoyu: [number, number, number] = [255, 255, 255];
  const enAcik: [number, number, number] = [0, 0, 0];
  for (let yer = 0; yer < pikseller.length; yer += 4) {
    for (const kanal of KANALLAR) {
      const deger = pikseller[yer + kanal] ?? 0;
      if (deger < enKoyu[kanal]) {
        enKoyu[kanal] = deger;
      }
      if (deger > enAcik[kanal]) {
        enAcik[kanal] = deger;
      }
    }
  }
  return { enKoyu, enAcik };
}
