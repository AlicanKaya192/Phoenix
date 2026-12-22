import type { AramaMetinleri } from "./tr";

export const fr: AramaMetinleri = {
  yerTutucu: "Rechercher dans les discussions",
  tumProjeler: "Tous les projets",
  ajan: (ad) => `Agent : ${ad}`,
  hepsi: "tous",
  sonuc: (sayi) => (sayi <= 1 ? `${sayi} résultat` : `${sayi} résultats`),
  araniyor: "Recherche…",
  yok: "Aucun message ne contient ces mots.",
  hata: "La recherche a échoué. Tapez pour réessayer.",
  maskelendi: "masqué",
  yerel: "La recherche se fait sur cet ordinateur.",
  gez: "parcourir",
  ac: "ouvrir",
};
