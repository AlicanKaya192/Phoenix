import type { KayitMetinleri } from "./tr";

export const de: KayitMetinleri = {
  soru: "Diesen Chat in deinem Vault speichern?",
  aciklama:
    "Wenn ja, entsteht in deinem Vault eine Notiz, die mit dem Chat weitergeschrieben wird. Der Chat bleibt in jedem Fall links stehen.",
  kapali: (klasor: string) =>
    `Wenn ja, wird der Vault eingeschaltet und der Chat dort in eine Notiz geschrieben: ${klasor}. Der Chat bleibt in jedem Fall links stehen.`,
  evet: "Ja, speichern",
  hayir: "Nein, nicht speichern",
  once: "Wähle zuerst, dann geht deine Nachricht raus.",
  isaret: "im Vault",
  isaretAciklama: "Notiz dieses Chats im Vault öffnen",
  ayar: "Chats im Vault speichern",
  ayarAciklama:
    "Phoenix kann bei jedem neuen Chat fragen oder sich an deine Antwort hier halten. Chats bleiben in jedem Fall links stehen.",
  sor: "Fragen",
  hep: "Immer speichern",
  hic: "Nie speichern",
  klasor: "Chats",
  sen: "Du",
  dosyalar: "Geänderte Dateien",
};
