import type { AramaMetinleri } from "./tr";

export const de: AramaMetinleri = {
  yerTutucu: "Chats durchsuchen",
  tumProjeler: "Alle Projekte",
  ajan: (ad) => `Agent: ${ad}`,
  hepsi: "alle",
  sonuc: (sayi) => (sayi === 1 ? "1 Treffer" : `${sayi} Treffer`),
  araniyor: "Suche läuft …",
  yok: "Keine Nachricht enthält diese Wörter.",
  hata: "Die Suche ist fehlgeschlagen. Zum Wiederholen tippen.",
  maskelendi: "verborgen",
  yerel: "Gesucht wird auf diesem Computer.",
  gez: "bewegen",
  ac: "öffnen",
};
