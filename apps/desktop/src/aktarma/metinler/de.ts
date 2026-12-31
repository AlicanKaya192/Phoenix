import type { AktarmaMetinleri } from "./tr";

export const de: AktarmaMetinleri = {
  baslik: "Chats aus anderen Apps übernehmen",
  nereden: "Woher",
  dosyadan: "ChatGPT und claude.ai",
  ara: "In Titeln und Projekten suchen",
  sohbet: (n) => (n === 1 ? "1 Chat" : `${n} Chats`),
  mesaj: (n) => (n === 1 ? "1 Nachricht" : `${n} Nachrichten`),
  adsiz: "Chat ohne Titel",
  projesiz: "Ohne Projekt",
  projeninHepsi: (ad) => `${ad}: alle Chats`,
  hepsi: "Alle",
  burada: "In Phoenix",
  okunuyor: "Chats werden gelesen …",
  yok: (ad) => `Auf diesem Computer gibt es keine Chats aus ${ad} zu übernehmen.`,
  dosyaAnlat:
    "Diese Chats liegen in deinem Konto, nicht auf deinem Computer. Exportiere deine Daten (ChatGPT: Einstellungen, Datenkontrollen; claude.ai: Einstellungen, Datenschutz). Entpacke die ZIP-Datei, die du per E-Mail bekommst, und wähle den Ordner.",
  klasorSec: "Ordner wählen",
  baskaKlasor: "Anderen Ordner wählen",
  dosyaSorunu: {
    no_chats:
      "In diesem Ordner wurden keine Chats gefunden. Er sollte die Datei conversations.json enthalten.",
    too_large: "Diese Datei ist zu groß, um sie zu lesen.",
    unreadable: "Der Ordner konnte nicht gelesen werden.",
  },
  nasilSurer: {
    claude:
      "Der Chat wird kopiert, das Original bleibt, wo es ist. Wenn du schreibst, macht Claude dort weiter, wo es aufgehört hat.",
    codex:
      "Der Chat wird kopiert, das Original bleibt, wo es ist. Wenn du schreibst, macht Codex dort weiter, wo es aufgehört hat.",
    gemini:
      "Der Chat wird kopiert, das Original bleibt, wo es ist. Wenn du schreibst, bekommt Gemini den Text des Gesprächs und macht von dort weiter.",
    dosya:
      "Chats aus ChatGPT gehen mit Codex weiter, Chats aus claude.ai mit Claude. Wenn du schreibst, bekommt der Agent den Text des Gesprächs.",
  },
  secili: (n) => `${n} ausgewählt`,
  vazgec: "Abbrechen",
  aktar: "Übernehmen",
  aktariliyor: "Wird übernommen …",
  eksik: (n) =>
    n === 1
      ? "1 Chat konnte nicht gelesen werden; die anderen sind da."
      : `${n} Chats konnten nicht gelesen werden; die anderen sind da.`,
  olmadi: "Das hat nicht geklappt. Versuche es noch einmal.",
  aktarildi: (ad) => `Dieser Chat wurde aus ${ad} übernommen`,
  asliDuruyor: "Das Original ist dort unverändert.",
  kapat: "Schließen",
};
