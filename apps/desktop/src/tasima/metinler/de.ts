import type { TasimaMetinleri } from "./tr";

export const de: TasimaMetinleri = {
  sen: "Du",
  tamaminiGoster: "Alles zeigen",
  dahaAz: "Weniger zeigen",
  disaridaKalan: (sayi) =>
    sayi === 1
      ? "die älteste Nachricht geht nicht mit"
      : `die ${sayi} ältesten Nachrichten gehen nicht mit`,
  gelen: (ad) => `Von ${ad} verschobener Chat`,
  araclar: (ad) => `${ad} · Werkzeuge`,
  eskisiDuruyor: "Der frühere Chat bleibt, wie er war; dies ist die verschobene Kopie.",
};
