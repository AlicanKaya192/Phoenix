import type { CanliMetinleri } from "./tr";

export const fr: CanliMetinleri = {
  ad: "Code et résultat en direct",
  kod: "Code",
  sonuc: "Résultat",
  gizle: "Masquer",
  onceki: "Précédent",
  sonraki: "Suivant",
  kodYok: "Dès que l’agent écrit un fichier, le code apparaît ici.",
  sonucYok:
    "Dès que l’agent lance une commande, le résultat apparaît ici. Les valeurs d’un entraînement sont tracées en lignes.",
  calisiyor: "En cours…",
  ciktiYok: "Terminé sans sortie.",
  olcum: (ad, sayi) => `${ad}, ${sayi} valeurs`,
};
