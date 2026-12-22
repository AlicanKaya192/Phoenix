import type { AramaMetinleri } from "./tr";

export const en: AramaMetinleri = {
  yerTutucu: "Search the chats",
  tumProjeler: "All projects",
  ajan: (ad) => `Agent: ${ad}`,
  hepsi: "all",
  sonuc: (sayi) => (sayi === 1 ? "1 result" : `${sayi} results`),
  araniyor: "Searching…",
  yok: "No message holds these words.",
  hata: "The search failed. Type to try again.",
  maskelendi: "masked",
  yerel: "The search runs on this computer.",
  gez: "move",
  ac: "open",
};
