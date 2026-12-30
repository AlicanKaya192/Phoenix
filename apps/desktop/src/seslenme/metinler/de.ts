import type { SeslenmeMetinleri } from "./tr";

export const de: SeslenmeMetinleri = {
  kime: "Wen ansprechen",
  onaGider: "Bekommt die letzte Antwort und deinen Text",
  onunlaBaslar: "Der Chat beginnt damit",
  hazirDegil: (ad: string) =>
    `${ad} ist gerade nicht verfügbar. Du kannst es unter Einstellungen › Konten und Modelle verbinden.`,
  turSuruyor: "Warte, bis dieser Zug endet, um einen anderen Agenten anzusprechen.",
  eklerGitmez:
    "Bilder und Dateien gehen nicht an einen anderen Agenten. Entferne sie und sende noch einmal.",
};
