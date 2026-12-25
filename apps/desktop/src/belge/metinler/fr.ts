import type { BelgeMetinleri } from "./tr";

export const fr: BelgeMetinleri = {
  yorum: "Ton commentaire",
  yerTutucu: "Que faut-il changer ici ?",
  gonder: (ajan) => `Envoyer à ${ajan}`,
  vazgec: "Annuler",
  gitmedi: "Le commentaire n’a pas été envoyé. Ton texte est toujours là.",
  modelSonra: "L’agent travaille : un autre modèle commence au prochain tour.",
  ipucu: "Clique sur un passage et écris ce qui doit changer ; seul ce passage sera modifié.",
  duzenlemeIpucu:
    "Clique sur un passage pour changer sa forme à la main, ou écris ce qui doit changer.",
  kaydedilmedi:
    "La modification n'a pas été enregistrée : le document a changé entre-temps. Voici sa version actuelle.",
  bicim: "Mise en forme",
  bicimler: { kalin: "Gras", italik: "Italique", baslik: "Titre", liste: "Liste" },
  baglanti: "Lien",
  adres: "Adresse du lien",
  baglantiYap: "Ajouter le lien",
  genislik: "Largeur du panneau",
  genislikIpucu: "Fais glisser pour changer la largeur, double-clique pour la rétablir",
};
