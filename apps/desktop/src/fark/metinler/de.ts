import type { FarkMetinleri } from "./tr";

export const de: FarkMetinleri = {
  degisiklikler: "Änderungen",
  sohbeteDon: "Zurück zum Chat",
  farkiAc: "Diff öffnen",
  toplam: (dosya, satir) => `${dosya} ${dosya === 1 ? "Datei" : "Dateien"} · ${satir}`,
  tur: { added: "neu", modified: "geändert", removed: "gelöscht", renamed: "verschoben" },
  okunuyor: "Änderungen werden gelesen…",
  depoYok: "Dieser Ordner ist kein Git-Repository; Änderungen können nicht gezeigt werden.",
  okunamadi:
    "Die Änderungen konnten nicht gelesen werden. Ist Git installiert und der Ordner noch da?",
  degisiklikYok: "Seit dem letzten Commit hat sich keine Datei geändert.",
  gizli: "Diese Datei kann Schlüssel oder Passwörter enthalten; ihr Inhalt wird nicht gezeigt.",
  ikili: "Binärdatei; sie hat keine Zeilen.",
  satirYok: "Der Inhalt ist unverändert.",
  kisaltildi: "Der Diff ist sehr lang; ein Teil wird nicht gezeigt.",
  satiraYorum: (no, silinmis) =>
    silinmis ? `Gelöschte Zeile ${no} kommentieren` : `Zeile ${no} kommentieren`,
  satiraYaz: "Diese Zeile kommentieren",
  vazgec: "Abbrechen",
  ekle: "Kommentar hinzufügen",
  sen: "Du",
  duzenle: "Bearbeiten",
  sil: "Löschen",
  yorumSayisi: (sayi) =>
    sayi === 0 ? "Keine Kommentare" : sayi === 1 ? "1 Kommentar" : `${sayi} Kommentare`,
  yalnizcaYorumlar: "An den Agenten gehen nur deine Kommentare; der Diff selbst bleibt Daten.",
  gonder: (ajan) => `Kommentare an ${ajan} senden`,
  gonderilemedi: "Die Kommentare konnten nicht gesendet werden; sie sind noch hier.",
  mesajBasligi: "Kommentar des Nutzers (zu geänderten Zeilen):",
  mesajSatiri: (dosya, no, silinmis) =>
    silinmis ? `${dosya}, gelöschte Zeile ${no}:` : `${dosya}, Zeile ${no}:`,
};
