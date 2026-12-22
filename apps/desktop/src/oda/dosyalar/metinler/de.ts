import type { DosyaMetinleri } from "./tr";

export const de: DosyaMetinleri = {
  dosyalar: "Dateien",
  degisenDosyalar: "Geänderte Dateien",
  dosyaSayisi: (n) => (n === 1 ? "1 Datei" : `${n} Dateien`),
  degisiklikSayisi: (n) => (n === 1 ? "1 Änderung" : `${n} Änderungen`),
  degisti: "geändert",
  turler: {
    added: "hinzugefügt",
    modified: "geändert",
    removed: "gelöscht",
    renamed: "umbenannt oder verschoben",
  },
  gizliNotu: "Der Inhalt geheimer Dateien wird nicht angezeigt.",
  ilkDosyalar: (gosterilen, hepsi) =>
    `Die ersten ${gosterilen} von ${hepsi} Dateien werden angezeigt.`,
  dalsiz: "auf keinem Branch",
  ileride: (n) => `${n} voraus`,
  geride: (n) => `${n} zurück`,
  commitOnde: (n) => (n === 1 ? "1 Commit voraus" : `${n} Commits voraus`),
  worktreeSayisi: (n) => (n === 1 ? "1 Worktree" : `${n} Worktrees`),
  worktreeAdedi: (n) => `worktree: ${n}`,
  okunuyor: "Geänderte Dateien werden gelesen…",
  projeYok: "Wähle zuerst einen Projektordner, um seine geänderten Dateien zu sehen.",
  depoDegil:
    "Dieser Ordner ist kein Git-Repository. Geänderte Dateien lassen sich nur für Git-Repositorys anzeigen.",
  okunamadi:
    "Die geänderten Dateien konnten nicht gelesen werden. Phoenix versucht es in ein paar Sekunden erneut.",
  eskiOlabilir: "Das letzte Lesen ist fehlgeschlagen; die Anzeige ist vielleicht veraltet.",
  degisiklikYok: "Seit dem letzten Commit hat sich keine Datei geändert.",
  daldanBeriYok: (dal) => `Seit der Abzweigung von ${dal} hat sich keine Datei geändert.`,
  dosyaSec: "Wähle eine Datei, um ihre Unterschiede und ihren Verlauf zu sehen.",
  farkOkunuyor: "Unterschiede werden gelesen…",
  farkOkunamadi:
    "Die Unterschiede konnten nicht gelesen werden. Phoenix versucht es in ein paar Sekunden erneut.",
  artikDegismemis: "Diese Datei hat keine Änderungen mehr.",
  ikili: "Diese Datei ist kein Text; ihre Zeilen lassen sich nicht vergleichen.",
  uzun: "Die Unterschiede sind sehr lang; nur ein Teil wird angezeigt.",
  satirYok: "Es gibt keine geänderten Zeilen anzuzeigen.",
  eskiYeri: (yol) => `Früher unter: ${yol}`,
  gecmis: "Verlauf der Datei",
  gecmisYok:
    "Kein Agent hat diese Datei erkennbar geöffnet oder bearbeitet. Änderungen durch Befehle erscheinen hier nicht.",
  worktreeler: "Worktrees",
  acikOturum: (n) => (n === 1 ? "1 Sitzung offen" : `${n} Sitzungen offen`),
  dal: "Branch",
  ajan: "Agent",
  yol: "Pfad",
  durum: "Status",
  projeKlasoru: "Projektordner",
  oturumAcik: "Sitzung offen",
  oturumYok: "keine Sitzung offen",
  kaldir: "Entfernen",
  worktreeKaldir: (ad) => `Entfernen: ${ad}`,
  sandboxDegil: "Ein Worktree ist keine Sandbox.",
  kaldirilsinMi: "Diesen Worktree entfernen?",
  kapat: "Schließen",
  dalKalir: { once: "Der Branch", sonra: "bleibt erhalten" },
  dalYok: "Dieser Worktree ist auf keinem Branch",
  kaydedilmemis: (n) =>
    n === 1
      ? "1 nicht gespeicherte Änderung: Zuerst wird ein Kontrollpunkt angelegt"
      : `${n} nicht gespeicherte Änderungen: Zuerst wird ein Kontrollpunkt angelegt`,
  kaydedilmemisBilinmiyor:
    "Nicht gespeicherte Änderungen ließen sich nicht zählen; falls es welche gibt, wird zuerst ein Kontrollpunkt angelegt",
  acikKaldirilamaz: "Ein Worktree mit offener Sitzung kann nicht entfernt werden.",
  iptal: "Abbrechen",
  kaldiriliyor: "Wird entfernt…",
  engeller: {
    in_use: "Nicht entfernt: Darin ist eine Sitzung offen. Stoppe zuerst die Sitzung.",
    unsaved_files:
      "Nicht entfernt: Dateien, die in keinem Kontrollpunkt liegen, gingen verloren. Verschiebe sie zuerst an einen anderen Ort:",
    linked_folders:
      "Nicht entfernt: Er enthält Verknüpfungen zu anderen Ordnern, deren Inhalt mitgelöscht werden könnte. Entferne zuerst diese Verknüpfungen:",
    loose_commits:
      "Nicht entfernt: Commits, die auf keinem Branch liegen, gingen verloren. Lege sie zuerst auf einen Branch.",
  },
  kaldirilamadi: (neden) => `Der Worktree konnte nicht entfernt werden: ${neden}`,
  dahaVar: (n) => `und ${n} weitere`,
  ciGecti: "CI bestanden",
  farkiAc: "Unterschiede öffnen",
};
