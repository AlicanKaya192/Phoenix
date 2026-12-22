import type { FarkMetinleri } from "./tr";

export const fr: FarkMetinleri = {
  degisiklikler: "Modifications",
  sohbeteDon: "Retour à la discussion",
  farkiAc: "Ouvrir le diff",
  toplam: (dosya, satir) => `${dosya} ${dosya < 2 ? "fichier" : "fichiers"} · ${satir}`,
  tur: { added: "nouveau", modified: "modifié", removed: "supprimé", renamed: "déplacé" },
  okunuyor: "Lecture des modifications…",
  depoYok: "Ce dossier n’est pas un dépôt git ; ses modifications ne peuvent pas être affichées.",
  okunamadi:
    "Les modifications n’ont pas pu être lues. Git est-il installé et le dossier toujours là ?",
  degisiklikYok: "Aucun fichier n’a changé depuis le dernier commit.",
  gizli: "Ce fichier peut contenir des clés ou des mots de passe ; son contenu n’est pas affiché.",
  ikili: "Fichier binaire ; il n’a pas de lignes.",
  satirYok: "Son contenu n’a pas changé.",
  kisaltildi: "Le diff est très long ; une partie n’est pas affichée.",
  satiraYorum: (no, silinmis) =>
    silinmis ? `Commenter la ligne supprimée ${no}` : `Commenter la ligne ${no}`,
  satiraYaz: "Commenter cette ligne",
  vazgec: "Annuler",
  ekle: "Ajouter le commentaire",
  sen: "Vous",
  duzenle: "Modifier",
  sil: "Supprimer",
  yorumSayisi: (sayi) =>
    sayi === 0 ? "Aucun commentaire" : sayi === 1 ? "1 commentaire" : `${sayi} commentaires`,
  yalnizcaYorumlar: "Seuls vos commentaires vont à l’agent ; le contenu du diff reste une donnée.",
  gonder: (ajan) => `Envoyer les commentaires à ${ajan}`,
  gonderilemedi: "Les commentaires n’ont pas pu être envoyés ; ils sont toujours ici.",
  mesajBasligi: "Commentaire de l’utilisateur (sur des lignes modifiées) :",
  mesajSatiri: (dosya, no, silinmis) =>
    silinmis ? `${dosya}, ligne supprimée ${no} :` : `${dosya}, ligne ${no} :`,
};
