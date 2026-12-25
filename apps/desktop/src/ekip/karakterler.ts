import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";

/** The ready-made characters of an agent, in the order they are offered; the ids are what is saved. */
export const KARAKTERLER = [
  "damla",
  "bulut",
  "kaktus",
  "kup",
  "kabak",
  "mantar",
  "ahtapot",
  "limon",
  "tas",
  "yumurta",
  "kurbaga",
  "alev",
] as const;

export type Karakter = (typeof KARAKTERLER)[number];

/** `null` for none and for one only a newer Phoenix knows. */
export function bilinenKarakter(kimlik: string | undefined): Karakter | null {
  return KARAKTERLER.find((aday) => aday === kimlik) ?? null;
}

/** The first one no agent has; once each has a taker, the first of those with the fewest. */
export function bostaKarakter(tanimlar: readonly AgentDefinition[]): Karakter {
  const sahipSayisi = (karakter: Karakter) =>
    tanimlar.filter(({ character }) => character === karakter).length;
  return KARAKTERLER.reduce((enBos, aday) =>
    sahipSayisi(aday) < sahipSayisi(enBos) ? aday : enBos,
  );
}
