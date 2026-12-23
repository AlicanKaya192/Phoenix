import type { KopmaMetinleri } from "./tr";

export const en: KopmaMetinleri = {
  kapandi: (ad: string) => `${ad}'s process ended unexpectedly`,
  yenidenBaglandi: (sayi: number) => `Reconnected · record complete, ${sayi} events`,
  yaridaKaldi: "cut off",
  baslik: (sayi: number) =>
    sayi === 1 ? "A tool call was cut off" : `${sayi} tool calls were cut off`,
  seninKararin: (ad: string) => `${ad} · your decision`,
  aciklama: (sayi: number) =>
    sayi === 1
      ? "This call was running when the process ended; how far it got is not known. Phoenix never runs a call again by itself."
      : "These calls were running when the process ended; how far they got is not known. Phoenix never runs calls again by itself.",
  yenidenCalistir: "Run again",
  baskaSoyle: "No, don't run it; I'll write what to do",
  yinelendi: "asked to run again",
  yinelenmedi: "not run again",
  surdurulemedi: (ad: string) => `The ${ad} session cannot go on where it left off`,
  surdurulemediAciklama:
    "Phoenix could not reconnect in this turn. The chat is still on record and nothing was deleted. If you write a new message, it tries once more.",
  yeniOturum: "Start a new session",
};
