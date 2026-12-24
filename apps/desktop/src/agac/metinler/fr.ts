import type { AgacMetinleri } from "./tr";

const messages = (sayi: number) => (sayi <= 1 ? `${sayi} message` : `${sayi} messages`);

export const fr: AgacMetinleri = {
  agac: "Arbre de la session",
  catalla: "Bifurquer ici",
  catal: (baslik) => `Bifurcation : ${baslik}`,
  catalSayisi: (sayi) => (sayi <= 1 ? `${sayi} bifurcation` : `${sayi} bifurcations`),
  kapat: "Fermer",
  okunuyor: "Lecture de l’arbre…",
  okunamadi: "L’arbre de la session n’a pas pu être lu.",
  dallar: "Branches",
  asil: (mesaj) => `session d’origine · ${messages(mesaj)}`,
  ayrildi: (saat, mesaj) => `séparée au message de ${saat} · ${messages(mesaj)}`,
  listedeDegil: "retirée de la liste",
  ozetYok: "Cette branche n’a pas de résumé.",
  yaklasik: (token) => `environ ${token} tokens`,
  ozetleyen: "Modèle qui écrit le résumé",
  ozetCikar: "Résumer",
  ozetCikiyor: "Résumé en cours…",
  yenidenOzet: "Résumer à nouveau",
  ozetKunyesi: (model, token) => `Résumé de la branche · ${model} · ${token} tokens utilisés`,
  ozetEskidi: "La branche a continué depuis ce résumé.",
  ozetOlmadi: "Le résumé n’a pas pu être fait. Rien n’a été écrit dans aucune session.",
  soyagaci: "Origine · qui a lancé qui",
  sen: "Vous",
  oturumuActi: "avez ouvert la session",
  senin: "à votre demande",
  devirle: (ad) => `← ${ad}`,
  tasimayla: (ad) => `← ${ad} · déplacée`,
  catalIle: (ad) => `← ${ad} · bifurcation`,
  kayitDegismez: "Une bifurcation ne modifie pas l’historique de la session d’origine.",
  dosyalarOrtak:
    "Les fichiers ne bifurquent pas : les deux sessions travaillent dans le même dossier.",
  desteklenmeyen: "Le bouton n’apparaît pas pour les CLI qui ne savent pas bifurquer.",
  ayrildigiYer: (saat, sar) => ["Séparée au message de ", sar(saat), " de la session d’origine"],
  asilDegismez: "l’historique de la session d’origine ne change pas",
  asilaGit: "Aller à la session d’origine",
  basladi: "La bifurcation commence ici",
  kopya:
    "Ce n’est pas l’historique de la CLI mais une copie non résumée : les messages ci-dessus sont donnés à l’agent comme données avec votre premier message.",
  disaridaKalan: (sayi) =>
    sayi <= 1
      ? "le message le plus ancien n’a pas été repris"
      : `les ${sayi} messages les plus anciens n’ont pas été repris`,
  oncekiler: (sayi) =>
    sayi <= 1 ? "Afficher 1 message précédent" : `Afficher ${sayi} messages précédents`,
  acilamadi: "La bifurcation n’a pas pu être ouverte.",
};
