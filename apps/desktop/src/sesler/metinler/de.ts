import type { SesMetinleri } from "./tr";

export const de: SesMetinleri = {
  grup: "Benachrichtigungstöne",
  durum: { acik: "an", kapali: "aus" },
  aciklama: "Sind die Töne aus, macht nichts ein Geräusch.",
  secenekler: "Toneinstellungen",
  olaylar: {
    onay: "Wartet auf Erlaubnis",
    bitti: "Fertig",
    hata: "Fehler",
    mesaj: "Nachricht zwischen Agenten",
  },
  sesler: {
    "kisa-can": "Kurze Glocke",
    yumusak: "Sanft",
    "iki-vurus": "Zweimal klopfen",
    yok: "Keiner",
  },
  dinle: (olay) => `Anhören: ${olay}`,
  ozelZil: "Eigener Ton",
  ozelZilAciklama:
    "Nur eine Tondatei, die du auf diesem Computer auswählst. Adressen und Downloads gehen nicht.",
  dosyaSec: "Datei auswählen",
  duzey: "Lautstärke",
  sorunlar: {
    missing: "Die gewählte Datei ist nicht mehr da.",
    unreadable: "Die Datei ist beschädigt oder nicht lesbar.",
    too_large: "Die Datei ist zu groß; höchstens 2 MB sind möglich.",
    unsupported: "Nur WAV- und MP3-Dateien werden abgespielt.",
    failed: "Phoenix konnte die Datei nicht erreichen.",
  },
  hazirDonuldu: "Stattdessen kommt ein eingebauter Ton.",
};
