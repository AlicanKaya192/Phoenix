import type { OnizlemeMetinleri } from "./tr";

export const de: OnizlemeMetinleri = {
  onizleme: "Vorschau",
  adres: "Adresse",
  yenile: "Neu laden",
  kapat: "Vorschau schließen",
  yerel: "lokal",
  dis: "extern",
  kip: "Vorschaumodus",
  gezin: "Ansehen",
  tasarim: "Gestalten",
  bosBaslik: "Adresse deines Servers eingeben",
  bosAciklama:
    "Nur Seiten auf diesem Computer öffnen sich ohne Nachfrage. Was eine Seite selbst von außen lädt (Schriften, Bilder), wird nicht gefragt.",
  araclar: {
    ad: "Markierwerkzeuge",
    sec: "Element wählen",
    pen: "Stift",
    box: "Rechteck",
    text: "Text hinzufügen",
    geriAl: "Letzte Markierung zurücknehmen",
    temizle: "Markierungen löschen",
    secIpucu: "Klicke auf der Seite ein Element an.",
    cizIpucu: "Zeichne auf die Seite; ihr Bild geht mit deiner Nachricht.",
    resimsiz: "Lokale Modelle nehmen keine Bilder; du kannst ein Element wählen.",
  },
  resimleGider:
    "Was du schreibst, geht als Nachricht, mit einem Bild der Seite samt deinen Markierungen.",
  goruntuYok: "Von der Seite konnte kein Bild gemacht werden. Deine Markierungen sind noch da.",
  secilen: "Gewähltes Element",
  disMetin: "Text von außen · geht als Daten an den Agenten",
  istek: "Was soll sich ändern?",
  nasilGider: "Was du schreibst, geht als Nachricht, der Text des Elements als Daten.",
  sohbetYok: "Öffne einen Chat, um es zu senden.",
  ayri: "Die Vorschau läuft getrennt; an Dateien und Rechte von Phoenix kommt sie nicht.",
  disBaslik: "Externe Adresse öffnen?",
  disAciklama: "Die Vorschau will zu einer Adresse außerhalb dieses Computers:",
  disUyari:
    "Die Website sieht deinen Besuch und die IP-Adresse dieses Computers. Die Erlaubnis gilt nur für diese Website und diese Vorschau.",
  vazgec: "Abbrechen",
  ac: "Öffnen",
  politikaKapali: "Die Richtliniendatei dieses Computers sperrt externe Adressen.",
  acilmaz:
    "Diese Adresse öffnet sich nicht in der Vorschau. Nur http- und https-Seiten, nie die von Phoenix selbst.",
  acilamadi: "Die Vorschau ließ sich nicht öffnen.",
  gonderilemedi: "Die Nachricht wurde nicht gesendet. Dein Text ist noch da.",
  anlat: (ajan) => (ajan === null ? "Dem Agenten sagen" : `${ajan} sagen`),
};
