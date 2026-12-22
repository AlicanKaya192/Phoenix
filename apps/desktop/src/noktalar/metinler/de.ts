import type { NoktaMetinleri } from "./tr";

export const de: NoktaMetinleri = {
  noktalar: "Kontrollpunkte",
  sayi: (sayi) => (sayi === 1 ? "1 Punkt" : `${sayi} Punkte`),
  kapat: "Kontrollpunkte schließen",
  neden: {
    prompt: "nach der Eingabe",
    tool: "nach einem Werkzeug",
    before_restore: "vor dem Zurückgehen",
    before_removal: "vor dem Entfernen",
    other: "von Hand",
  },
  phoenix: "Phoenix",
  dosya: (sayi) => (sayi === 0 ? "keine Änderung" : sayi === 1 ? "1 Datei" : `${sayi} Dateien`),
  buNoktayaDon: "Zu diesem Punkt zurück",
  onizleniyor: "Es wird geprüft, was sich ändern würde…",
  aynisi: "Der Ordner ist bereits wie an diesem Punkt.",
  yeniNokta:
    "Der jetzige Stand wird zuerst als neuer Punkt gesichert; nichts Gespeichertes wird gelöscht.",
  gizliler: ".env- und Schlüsseldateien kommen nie in die Kontrollpunkte.",
  vazgec: "Abbrechen",
  geriYukle: "Wiederherstellen",
  yukleniyor: "Wird wiederhergestellt…",
  yuklendi: "Wiederhergestellt. Der vorherige Stand liegt im obersten Punkt.",
  dokunulmadi: (sayi) =>
    sayi === 1
      ? "1 Datei blieb unberührt: An ihrer Stelle liegt etwas, das kein Punkt enthält."
      : `${sayi} Dateien blieben unberührt: An ihrer Stelle liegt etwas, das kein Punkt enthält.`,
  mesgul:
    "In diesem Ordner arbeitet ein Agent. Versuch es nach seiner Runde oder nach dem Stoppen erneut.",
  olmadi: "Die Wiederherstellung ist fehlgeschlagen.",
  okunuyor: "Kontrollpunkte werden gelesen…",
  okunamadi: "Die Kontrollpunkte konnten nicht gelesen werden.",
  bos: "Noch keine Kontrollpunkte. In einem Git-Repository entsteht einer nach jeder Nachricht und jedem Werkzeug, das Dateien ändert.",
};
