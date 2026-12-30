import type { ResimMetinleri } from "./tr";

export const fr: ResimMetinleri = {
  baslik: "Captures d'écran",
  ayar: "Ajouter des captures aux messages",
  aciklama:
    "La zone de saisie reçoit un bouton ; l'image de la seule fenêtre choisie est ajoutée au message.",
  uyari:
    "Les secrets visibles dans la fenêtre peuvent parvenir à l'agent. Vous voyez l'image d'abord, aucun agent ne la reçoit avant l'envoi et Phoenix ne la garde pas.",
  ekle: "Ajouter une capture",
  pencereler: "Quelle fenêtre ?",
  bakiliyor: "Recherche des fenêtres…",
  pencereYok: "Aucune fenêtre ouverte ne peut être capturée.",
  desteklenmiyor: "Les captures ne sont pas encore possibles sur ce système.",
  alinamadi: "Impossible de capturer cette fenêtre. Vérifiez qu'elle est ouverte et non réduite.",
  yerelOlmaz: "Impossible d'envoyer des images aux modèles locaux.",
  buyut: "Agrandir",
  cikar: "Retirer",
  onizleme: "L'image que recevra l'agent",
  kapat: "Fermer",
  gonderilmedi:
    "L'image n'est plus là, le message n'a pas été envoyé. Retirez-la et ajoutez-la de nouveau.",
  dolu: "Un message accepte 4 images au plus.",
  gonderilen: (n) => (n < 2 ? `${n} capture` : `${n} captures`),
};
