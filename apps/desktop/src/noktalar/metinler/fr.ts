import type { NoktaMetinleri } from "./tr";

export const fr: NoktaMetinleri = {
  noktalar: "Points de contrôle",
  sayi: (sayi) => (sayi < 2 ? `${sayi} point` : `${sayi} points`),
  kapat: "Fermer les points de contrôle",
  neden: {
    prompt: "après le message",
    tool: "après un outil",
    before_restore: "avant le retour",
    before_removal: "avant la suppression",
    other: "à la main",
  },
  phoenix: "Phoenix",
  dosya: (sayi) =>
    sayi === 0 ? "aucun changement" : sayi === 1 ? "1 fichier" : `${sayi} fichiers`,
  buNoktayaDon: "Revenir à ce point",
  onizleniyor: "Vérification de ce qui changerait…",
  aynisi: "Le dossier est déjà dans l’état de ce point.",
  yeniNokta:
    "L’état actuel est d’abord gardé dans un nouveau point ; rien n’est effacé de l’historique.",
  gizliler: "Les fichiers .env et les clés n’entrent jamais dans les points.",
  vazgec: "Annuler",
  geriYukle: "Restaurer",
  yukleniyor: "Restauration…",
  yuklendi: "Restauré. L’état précédent est dans le point en haut de la liste.",
  dokunulmadi: (sayi) =>
    sayi === 1
      ? "1 fichier n’a pas été touché : à sa place se trouve quelque chose qu’aucun point ne garde."
      : `${sayi} fichiers n’ont pas été touchés : à leur place se trouve quelque chose qu’aucun point ne garde.`,
  mesgul:
    "Un agent travaille dans ce dossier. Réessayez quand son tour sera fini ou après l’avoir arrêté.",
  olmadi: "La restauration a échoué.",
  okunuyor: "Lecture des points de contrôle…",
  okunamadi: "Les points de contrôle n’ont pas pu être lus.",
  bos: "Aucun point pour l’instant. Dans un dépôt git, il y en a un après chaque message et chaque outil qui modifie des fichiers.",
};
