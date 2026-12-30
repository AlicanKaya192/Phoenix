import type { BelgeMetinleri } from "./tr";

export const fr: BelgeMetinleri = {
  yorum: "Votre commentaire",
  yerTutucu: "Que faut-il changer ici ?",
  gonder: (ajan) => `Envoyer à ${ajan}`,
  vazgec: "Annuler",
  gitmedi: "Le commentaire n’a pas été envoyé. Votre texte est toujours là.",
  modelSonra: "L’agent travaille : un autre modèle commence au prochain tour.",
  ipucu: "Cliquez sur un passage et écrivez ce qui doit changer ; seul ce passage sera modifié.",
  duzenlemeIpucu:
    "Cliquez sur un passage pour changer sa forme à la main, ou écrivez ce qui doit changer.",
  kaydedilmedi:
    "La modification n'a pas été enregistrée : le document a changé entre-temps. Voici sa version actuelle.",
  bicim: "Mise en forme",
  bicimler: { kalin: "Gras", italik: "Italique", baslik: "Titre", liste: "Liste" },
  baglanti: "Lien",
  adres: "Adresse du lien",
  baglantiYap: "Ajouter le lien",
  genislik: "Largeur du panneau",
  genislikIpucu: "Faites glisser pour changer la largeur, double-cliquez pour la rétablir",
};
