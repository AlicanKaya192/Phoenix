import type { OneriMetinleri } from "./tr";

export const en: OneriMetinleri = {
  baslik: (ad) => `Skill suggestion: ${ad}`,
  ne: "The agent made a method of the finished work. If you do not add it, nothing is saved.",
  incele: "Review",
  kapat: "Close the text",
  yokSay: "Ignore",
  ekle: "Add to Phoenix",
  eklendi: "added",
  yokSayildi: "ignored",
  eklenemedi: "The skill was not added",
  grup: "Skill suggestions",
  ayar: "Let agents suggest skills",
  ayarAciklama:
    "When Claude, Codex or Gemini finds a method in finished work that will be useful again, it shows it as a card in the chat. Nothing is saved until you add it. It holds for chats that start from now on.",
};
