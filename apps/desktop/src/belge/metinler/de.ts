import type { BelgeMetinleri } from "./tr";

export const de: BelgeMetinleri = {
  yorum: "Dein Kommentar",
  yerTutucu: "Was soll sich hier ändern?",
  gonder: (ajan) => `An ${ajan} senden`,
  vazgec: "Abbrechen",
  gitmedi: "Der Kommentar wurde nicht gesendet. Dein Text ist noch da.",
  modelSonra: "Der Agent arbeitet: Ein anderes Modell beginnt mit dem nächsten Durchgang.",
  ipucu:
    "Klicke auf eine Stelle und schreib, was sich ändern soll; nur diese Stelle wird geändert.",
  duzenlemeIpucu:
    "Klicke auf eine Stelle, um ihre Form von Hand zu ändern, oder schreibe, was sich ändern soll.",
  kaydedilmedi:
    "Die Änderung wurde nicht gespeichert: Das Dokument hat sich inzwischen geändert. So sieht es jetzt aus.",
  bicim: "Format",
  bicimler: { kalin: "Fett", italik: "Kursiv", baslik: "Überschrift", liste: "Liste" },
  baglanti: "Link",
  adres: "Adresse des Links",
  baglantiYap: "Link einfügen",
  genislik: "Breite des Bereichs",
  genislikIpucu: "Ziehen ändert die Breite, Doppelklick setzt sie zurück",
};
