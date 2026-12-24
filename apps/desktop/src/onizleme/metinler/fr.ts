import type { OnizlemeMetinleri } from "./tr";

export const fr: OnizlemeMetinleri = {
  onizleme: "Aperçu",
  adres: "Adresse",
  yenile: "Recharger",
  kapat: "Fermer l’aperçu",
  yerel: "local",
  dis: "externe",
  kip: "Mode de l’aperçu",
  gezin: "Naviguer",
  tasarim: "Design",
  bosBaslik: "Saisis l’adresse de ton serveur",
  bosAciklama:
    "Seules les pages de cet ordinateur s’ouvrent sans demander. Ce qu’une page charge elle-même d’ailleurs (polices, images) n’est pas demandé.",
  sec: "Clique sur un élément de la page.",
  secilen: "Élément choisi",
  disMetin: "texte venu d’ailleurs · transmis à l’agent comme donnée",
  istek: "Que faut-il changer ?",
  nasilGider: "Ce que tu écris part comme message, le texte de l’élément comme donnée.",
  sohbetYok: "Ouvre une discussion pour l’envoyer.",
  ayri: "L’aperçu fonctionne à part ; il n’atteint ni les fichiers ni les droits de Phoenix.",
  disBaslik: "Ouvrir une adresse externe ?",
  disAciklama: "L’aperçu se dirige vers une adresse hors de cet ordinateur :",
  disUyari:
    "Le site voit ta visite et l’adresse IP de cet ordinateur. L’autorisation ne vaut que pour ce site et cet aperçu.",
  vazgec: "Annuler",
  ac: "Ouvrir",
  politikaKapali: "Le fichier de règles de cet ordinateur bloque les adresses externes.",
  acilmaz:
    "Cette adresse ne s’ouvre pas dans l’aperçu. Seules les pages http et https s’ouvrent, jamais celles de Phoenix.",
  acilamadi: "Impossible d’ouvrir l’aperçu.",
  gonderilemedi: "Le message n’a pas été envoyé. Ton texte est toujours là.",
  anlat: (ajan) => (ajan === null ? "Dire à l’agent" : `Dire à ${ajan}`),
};
