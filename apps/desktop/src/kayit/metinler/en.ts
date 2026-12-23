import type { KayitMetinleri } from "./tr";

export const en: KayitMetinleri = {
  soru: "Save this chat to your vault?",
  aciklama:
    "If yes, a note opens in your vault and is written as the chat goes on. The chat stays on the left either way.",
  kapali: (klasor: string) =>
    `If yes, the vault is turned on and the chat is written into a note there: ${klasor}. The chat stays on the left either way.`,
  evet: "Yes, save it",
  hayir: "No, do not save it",
  once: "Pick one before your message goes.",
  isaret: "in the vault",
  isaretAciklama: "Open this chat's note in the vault",
  ayar: "Save chats to the vault",
  ayarAciklama:
    "Phoenix can ask in every new chat, or go by an answer you give here. Chats stay on the left either way.",
  sor: "Ask",
  hep: "Always save",
  hic: "Never save",
  klasor: "Chats",
  sen: "You",
  dosyalar: "Changed files",
};
