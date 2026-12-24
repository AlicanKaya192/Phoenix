import type { AgacMetinleri } from "./tr";

const nachrichten = (sayi: number) => (sayi === 1 ? "1 Nachricht" : `${sayi} Nachrichten`);

export const de: AgacMetinleri = {
  agac: "Sitzungsbaum",
  catalla: "Ab hier abzweigen",
  catal: (baslik) => `Abzweig: ${baslik}`,
  catalSayisi: (sayi) => (sayi === 1 ? "1 Abzweig" : `${sayi} Abzweige`),
  kapat: "Schließen",
  okunuyor: "Sitzungsbaum wird gelesen…",
  okunamadi: "Der Sitzungsbaum konnte nicht gelesen werden.",
  dallar: "Zweige",
  asil: (mesaj) => `ursprüngliche Sitzung · ${nachrichten(mesaj)}`,
  ayrildi: (saat, mesaj) => `abgezweigt bei der Nachricht von ${saat} · ${nachrichten(mesaj)}`,
  listedeDegil: "aus der Liste entfernt",
  ozetYok: "Dieser Zweig hat keine Zusammenfassung.",
  yaklasik: (token) => `etwa ${token} Tokens`,
  ozetleyen: "Modell für die Zusammenfassung",
  ozetCikar: "Zusammenfassen",
  ozetCikiyor: "Wird zusammengefasst…",
  yenidenOzet: "Neu zusammenfassen",
  ozetKunyesi: (model, token) => `Zusammenfassung · ${model} · ${token} Tokens verbraucht`,
  ozetEskidi: "Der Zweig ging nach dieser Zusammenfassung weiter.",
  ozetOlmadi:
    "Es konnte keine Zusammenfassung erstellt werden. In keine Sitzung wurde etwas geschrieben.",
  soyagaci: "Herkunft · wer wen gestartet hat",
  sen: "Du",
  oturumuActi: "hat die Sitzung geöffnet",
  senin: "auf deinen Wunsch",
  devirle: (ad) => `← ${ad}`,
  tasimayla: (ad) => `← ${ad} · verschoben`,
  catalIle: (ad) => `← ${ad} · Abzweig`,
  kayitDegismez: "Ein Abzweig ändert den Verlauf der ursprünglichen Sitzung nicht.",
  dosyalarOrtak: "Dateien werden nicht abgezweigt: Beide Sitzungen arbeiten im selben Ordner.",
  desteklenmeyen: "Bei CLIs, die kein Abzweigen unterstützen, fehlt die Schaltfläche.",
  ayrildigiYer: (saat, sar) => [
    "Abgezweigt bei der Nachricht von ",
    sar(saat),
    " der ursprünglichen Sitzung",
  ],
  asilDegismez: "der Verlauf der ursprünglichen Sitzung bleibt unverändert",
  asilaGit: "Zur ursprünglichen Sitzung",
  basladi: "Hier beginnt der Abzweig",
  kopya:
    "Nicht der Verlauf der CLI, sondern eine ungekürzte Kopie: Die Nachrichten oben gehen mit deiner ersten Nachricht als Daten an den Agenten.",
  disaridaKalan: (sayi) =>
    sayi === 1
      ? "die älteste Nachricht wurde weggelassen"
      : `die ältesten ${sayi} Nachrichten wurden weggelassen`,
  oncekiler: (sayi) =>
    sayi === 1 ? "1 frühere Nachricht zeigen" : `${sayi} frühere Nachrichten zeigen`,
  acilamadi: "Der Abzweig konnte nicht geöffnet werden.",
};
