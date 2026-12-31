import type { TasimaMetinleri } from "./tr";

export const en: TasimaMetinleri = {
  sen: "You",
  tamaminiGoster: "Show all",
  dahaAz: "Show less",
  disaridaKalan: (sayi) =>
    sayi === 1 ? "the oldest message does not go" : `the ${sayi} oldest messages do not go`,
  gelen: (ad) => `Chat moved from ${ad}`,
  araclar: (ad) => `${ad} · tools`,
  eskisiDuruyor: "The earlier chat stays as it was; this is the copy that moved.",
};
