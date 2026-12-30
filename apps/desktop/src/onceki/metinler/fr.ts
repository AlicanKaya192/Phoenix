import type { OncekiMetinleri } from "./tr";

export const fr: OncekiMetinleri = {
  sordu: "A interrogé les sessions précédentes",
  saltOkur: "lecture seule",
  bulunamadi: "Aucune autre session ne contient ces mots.",
  veri: "Texte d’une session précédente · données",
  maskelendi: (n) => `secrets masqués : ${n}`,
  maske: "masqué",
  sen: "écrit par vous",
  arac: "a interrogé les sessions précédentes",
  ayar: "Les agents peuvent interroger les sessions précédentes",
  ayarAciklama:
    "Un agent lit de courts extraits des autres sessions du même projet. L’extrait est envoyé au fournisseur de l’agent qui demande, même si la conversation a eu lieu avec un autre fournisseur. Les secrets sont masqués.",
  denetim: "sessions précédentes ouvertes",
};
