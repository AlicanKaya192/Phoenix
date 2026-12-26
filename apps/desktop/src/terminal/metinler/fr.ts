import type { TerminalMetinleri } from "./tr";

export const fr: TerminalMetinleri = {
  terminal: "Terminal",
  yeni: "Nouveau terminal",
  sekmeyiKapat: (ad) => `Fermer le terminal ${ad}`,
  kapat: "Fermer le terminal",
  yukseklik: "Hauteur du terminal",
  gormez: "Les agents ne voient pas ce terminal et ne peuvent rien y écrire",
  uzaktanAcilmaz:
    "S’utilise uniquement depuis cette fenêtre, jamais depuis un téléphone ou un autre ordinateur. Phoenix ne transmet aucune de ses clés au terminal.",
  aciliyor: "Ouverture du terminal…",
  acilamadi: "Le terminal n’a pas pu s’ouvrir.",
  secili: (satir) => (satir === 1 ? "1 ligne sélectionnée" : `${satir} lignes sélectionnées`),
  maskelenir: "Ce qui ressemble à un secret est d’abord masqué.",
  sohbetYok: "Ouvrez une discussion où vous pouvez écrire.",
  cokUzun: "La sélection est trop longue. Sélectionnez moins de texte.",
  dolu: "Votre message est plein. Retirez d’abord une citation.",
  vazgec: "Annuler",
  mesajaEkle: "Ajouter au message",
  eklendi: (gizlenen) =>
    gizlenen === 0
      ? "Ajouté à votre message."
      : `Ajouté à votre message. ${gizlenen} ${gizlenen === 1 ? "valeur qui semblait secrète a été masquée" : "valeurs qui semblaient secrètes ont été masquées"}.`,
  eklenemedi: "L’ajout au message a échoué.",
  kapatilsinMi: "Fermer le terminal ?",
  calisiyor: "Un programme y tourne encore :",
  durdur: "Arrêter le programme et fermer",
  gizle: "Masquer le panneau, laisser le programme tourner",
  uygula: "Appliquer",
};
