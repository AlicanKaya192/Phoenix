import type { TasimaMetinleri } from "./tr";

export const fr: TasimaMetinleri = {
  sen: "Vous",
  tamaminiGoster: "Tout afficher",
  dahaAz: "Afficher moins",
  disaridaKalan: (sayi) =>
    sayi === 1
      ? "le message le plus ancien ne part pas"
      : `les ${sayi} messages les plus anciens ne partent pas`,
  gelen: (ad) => `Discussion déplacée depuis ${ad}`,
  araclar: (ad) => `${ad} · outils`,
  eskisiDuruyor: "L’ancienne discussion reste telle quelle ; ceci en est la copie déplacée.",
};
