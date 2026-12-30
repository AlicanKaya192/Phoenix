import type { KayitMetinleri } from "./tr";

export const fr: KayitMetinleri = {
  soru: "Enregistrer ce chat dans votre vault ?",
  aciklama:
    "Si oui, une note est créée dans votre vault et s’écrit au fil du chat. Le chat reste à gauche dans tous les cas.",
  kapali: (klasor: string) =>
    `Si oui, le vault est activé et le chat y est écrit dans une note : ${klasor}. Le chat reste à gauche dans tous les cas.`,
  evet: "Oui, l’enregistrer",
  hayir: "Non, ne pas l’enregistrer",
  once: "Choisissez avant l’envoi de votre message.",
  isaret: "dans le vault",
  isaretAciklama: "Ouvrir la note de ce chat dans le vault",
  ayar: "Enregistrer les chats dans le vault",
  ayarAciklama:
    "Phoenix peut demander à chaque nouveau chat, ou suivre la réponse donnée ici. Les chats restent à gauche dans tous les cas.",
  sor: "Demander",
  hep: "Toujours enregistrer",
  hic: "Ne jamais enregistrer",
  klasor: "Chats",
  sen: "Vous",
  dosyalar: "Fichiers modifiés",
};
