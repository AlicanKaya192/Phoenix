import type { ResimMetinleri } from "./tr";

export const de: ResimMetinleri = {
  baslik: "Bildschirmfotos",
  ayar: "Bildschirmfotos an Nachrichten anhängen",
  aciklama:
    "Das Eingabefeld bekommt eine Schaltfläche; ein Bild des einen Fensters, das du wählst, kommt zur Nachricht.",
  uyari:
    "Geheimnisse, die im Fenster zu sehen sind, können zum Agenten gelangen. Du siehst das Bild zuerst, kein Agent bekommt es vor dem Senden, und Phoenix behält es nicht.",
  ekle: "Bildschirmfoto hinzufügen",
  pencereler: "Welches Fenster?",
  bakiliyor: "Fenster werden gesucht…",
  pencereYok: "Kein offenes Fenster kann aufgenommen werden.",
  desteklenmiyor: "Auf diesem System sind Bildschirmfotos noch nicht möglich.",
  alinamadi:
    "Dieses Fenster konnte nicht aufgenommen werden. Es muss offen und darf nicht minimiert sein.",
  yerelOlmaz: "An lokale Modelle können keine Bilder gesendet werden.",
  buyut: "Größer zeigen",
  cikar: "Entfernen",
  onizleme: "Das Bild, das der Agent bekommt",
  kapat: "Schließen",
  gonderilmedi:
    "Das Bild ist nicht mehr da, die Nachricht wurde nicht gesendet. Entferne es und füge es neu hinzu.",
  dolu: "Eine Nachricht fasst höchstens 4 Bilder.",
  gonderilen: (n) => (n === 1 ? "1 Bildschirmfoto" : `${n} Bildschirmfotos`),
};
