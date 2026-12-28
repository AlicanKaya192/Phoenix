/** A colour as the graphics card takes it, each part from 0 to 1. */
export type Renk = [r: number, g: number, b: number];

/** The theme's tones for the map; `tokens.css` holds them as `--vault-…`. */
export interface VaultRenkleri {
  /** Light adds up on this theme's ground, as embers do in the dark. */
  isil: boolean;
  /** The ground itself is light. */
  acik: boolean;
  /** How much of a note is left while others are looked at. */
  soluk: number;
  /** One per group, in turn. */
  tonlar: Renk[];
  /** What a tone cools down to. */
  kul: Renk;
  /** The middle of a hot grain. */
  ak: Renk;
  /** What the fine grains fade towards on a light ground. */
  zemin: Renk;
  cizgi: Renk;
  vurgu: Renk;
  isin: Renk;
  /** The brain in the ring: its rim, its depth, and the current in it. */
  beyin: { acik: Renk; koyu: Renk; isik: Renk };
}

export const TON_SAYISI = 12;
const GRI: Renk = [0.5, 0.5, 0.5];

/** `#rrggbb` as numbers; grey where the page has no such token, as in tests. */
export function rengiCoz(deger: string): Renk {
  const [, r, g, b] = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(deger.trim()) ?? [];
  if (!r || !g || !b) {
    return GRI;
  }
  const kanal = (onaltilik: string) => Number.parseInt(onaltilik, 16) / 255;
  return [kanal(r), kanal(g), kanal(b)];
}

export function vaultRenkleri(oge: Element): VaultRenkleri {
  const stil = getComputedStyle(oge);
  const oku = (ad: string) => stil.getPropertyValue(ad).trim();
  const renk = (ad: string) => rengiCoz(oku(ad));
  const isil = oku("--vault-isil") === "1";
  const zemin = renk("--surface");
  return {
    isil,
    acik: zemin[0] + zemin[1] + zemin[2] > 1.5,
    soluk: isil ? 0.16 : 0.2,
    tonlar: Array.from({ length: TON_SAYISI }, (_, sira) => renk(`--vault-ton-${sira + 1}`)),
    kul: renk("--vault-kul"),
    ak: renk("--vault-ak"),
    zemin,
    cizgi: renk("--muted"),
    vurgu: renk("--accent"),
    isin: renk("--vault-isin"),
    beyin: {
      acik: renk("--vault-beyin"),
      koyu: renk("--vault-beyin-koyu"),
      isik: renk("--vault-beyin-isik"),
    },
  };
}

/** From one colour towards another. */
export function korRenk(a: Renk, b: Renk, pay: number): Renk {
  return [a[0] + (b[0] - a[0]) * pay, a[1] + (b[1] - a[1]) * pay, a[2] + (b[2] - a[2]) * pay];
}

/** The theme's colour at another strength, for the flat canvas over the map. */
export function yazili(renk: Renk, alfa: number): string {
  return `color(srgb ${renk.join(" ")} / ${alfa})`;
}
