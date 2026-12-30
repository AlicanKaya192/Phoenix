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
  bosBaslik: "Saisissez l’adresse de votre serveur",
  bosAciklama:
    "Seules les pages de cet ordinateur s’ouvrent sans demander. Ce qu’une page charge elle-même d’ailleurs (polices, images) n’est pas demandé.",
  araclar: {
    ad: "Outils d’annotation",
    sec: "Choisir un élément",
    pen: "Stylo",
    box: "Rectangle",
    text: "Ajouter du texte",
    geriAl: "Annuler la dernière marque",
    temizle: "Effacer les marques",
    secIpucu: "Cliquez sur un élément de la page.",
    cizIpucu: "Dessinez sur la page ; son image part avec votre message.",
    resimsiz: "Les modèles locaux n’acceptent pas d’images ; vous pouvez choisir un élément.",
  },
  resimleGider:
    "Ce que vous écrivez part comme message, avec une image de la page et de vos marques.",
  goruntuYok: "Impossible de prendre une image de la page. Vos marques sont toujours là.",
  secilen: "Élément choisi",
  disMetin: "texte venu d’ailleurs · transmis à l’agent comme donnée",
  istek: "Que faut-il changer ?",
  nasilGider: "Ce que vous écrivez part comme message, le texte de l’élément comme donnée.",
  sohbetYok: "Ouvrez une discussion pour l’envoyer.",
  ayri: "L’aperçu fonctionne à part ; il n’atteint ni les fichiers ni les droits de Phoenix.",
  disBaslik: "Ouvrir une adresse externe ?",
  disAciklama: "L’aperçu se dirige vers une adresse hors de cet ordinateur :",
  disUyari:
    "Le site voit votre visite et l’adresse IP de cet ordinateur. L’autorisation ne vaut que pour ce site et cet aperçu.",
  vazgec: "Annuler",
  ac: "Ouvrir",
  politikaKapali: "Le fichier de règles de cet ordinateur bloque les adresses externes.",
  acilmaz:
    "Cette adresse ne s’ouvre pas dans l’aperçu. Seules les pages http et https s’ouvrent, jamais celles de Phoenix.",
  acilamadi: "Impossible d’ouvrir l’aperçu.",
  gonderilemedi: "Le message n’a pas été envoyé. Votre texte est toujours là.",
  anlat: (ajan) => (ajan === null ? "Dire à l’agent" : `Dire à ${ajan}`),
};
