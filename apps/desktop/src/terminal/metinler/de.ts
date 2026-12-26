import type { TerminalMetinleri } from "./tr";

export const de: TerminalMetinleri = {
  terminal: "Terminal",
  yeni: "Neues Terminal",
  sekmeyiKapat: (ad) => `Terminal ${ad} schließen`,
  kapat: "Terminal schließen",
  yukseklik: "Höhe des Terminals",
  gormez: "Agenten sehen dieses Terminal nicht und können nichts eingeben",
  uzaktanAcilmaz:
    "Nur in diesem Fenster nutzbar, nie vom Handy oder einem anderen Computer. Phoenix gibt dem Terminal keinen seiner Schlüssel.",
  aciliyor: "Terminal wird geöffnet…",
  acilamadi: "Das Terminal ließ sich nicht öffnen.",
  secili: (satir) => (satir === 1 ? "1 Zeile ausgewählt" : `${satir} Zeilen ausgewählt`),
  maskelenir: "Was nach einem Geheimnis aussieht, wird vorher verdeckt.",
  sohbetYok: "Öffne dafür einen Chat, in dem du schreiben kannst.",
  cokUzun: "Die Auswahl ist zu lang. Wähle weniger aus.",
  dolu: "In deiner Nachricht ist kein Platz mehr. Entferne zuerst ein Zitat.",
  vazgec: "Abbrechen",
  mesajaEkle: "Zur Nachricht hinzufügen",
  eklendi: (gizlenen) =>
    gizlenen === 0
      ? "Zu deiner Nachricht hinzugefügt."
      : `Zu deiner Nachricht hinzugefügt. ${gizlenen} ${gizlenen === 1 ? "Wert, der" : "Werte, die"} nach Geheimnis ${gizlenen === 1 ? "aussah" : "aussahen"}, verdeckt.`,
  eklenemedi: "Es ließ sich nicht hinzufügen.",
  kapatilsinMi: "Terminal schließen?",
  calisiyor: "Darin läuft noch ein Programm:",
  durdur: "Programm beenden und schließen",
  gizle: "Bereich ausblenden, Programm weiterlaufen lassen",
  uygula: "Übernehmen",
};
