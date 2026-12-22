import type { Theme } from "../tema/tema";
import belirtecler from "../tema/tokens.css?raw";
import { type Palet, type Renk, renklerinUclari, type Uclar } from "./okunurluk";

// The numbers are read from the token file itself, so the calculation cannot
// drift from the colours on the screen.

/** The ready-made backgrounds; each name is also the prefix of its colours in the token file. */
export const MANZARALAR = ["kor-vadisi", "ogle-yaylasi"] as const;
export type Manzara = (typeof MANZARALAR)[number];

function renkOku(onalti: string): Renk {
  const kanal = (yer: number) => Number.parseInt(onalti.slice(yer, yer + 2), 16);
  return [kanal(1), kanal(3), kanal(5)];
}

function temaBlogu(tema: Theme): string {
  const bas = belirtecler.indexOf(`[data-tema="${tema}"] {`);
  return belirtecler.slice(bas, belirtecler.indexOf("\n}", bas));
}

function belirtec(blok: string, ad: string): string {
  const deger = new RegExp(`--${ad}:([^;]+);`).exec(blok)?.[1]?.trim();
  if (deger === undefined) {
    throw new Error(`tokens.css has no --${ad} where the glass needs it`);
  }
  return deger;
}

/** The strongest point of `--glow`, or `null` for a theme without one. */
function parilti(blok: string): Palet["parilti"] {
  const parcalar = /rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(belirtec(blok, "glow"));
  if (!parcalar) {
    return null;
  }
  const [r = 0, g = 0, b = 0, oran = 0] = parcalar.slice(1).map(Number);
  return { renk: [r, g, b], oran };
}

export function temaPaleti(tema: Theme): Palet {
  const blok = temaBlogu(tema);
  const renk = (ad: string) => renkOku(belirtec(blok, ad));
  return {
    bg: renk("bg"),
    side: renk("side"),
    fg: renk("fg"),
    muted: renk("muted"),
    parilti: parilti(blok),
  };
}

function manzaraUclari(manzara: Manzara): Uclar {
  const renkler = belirtecler.matchAll(new RegExp(`--${manzara}-[\\w-]+:\\s*(#[0-9a-f]{6});`, "g"));
  return renklerinUclari([...renkler].map(([, renk = ""]) => renkOku(renk)));
}

export const MANZARA_UCLARI: Record<Manzara, Uclar> = {
  "kor-vadisi": manzaraUclari("kor-vadisi"),
  "ogle-yaylasi": manzaraUclari("ogle-yaylasi"),
};
